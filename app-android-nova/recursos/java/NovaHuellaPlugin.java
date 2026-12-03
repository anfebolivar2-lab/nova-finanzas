package co.novafinanzas.app;

import android.content.pm.PackageManager;
import android.os.Build;

import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NovaHuella")
public class NovaHuellaPlugin extends Plugin {
    private static final int AUTENTICADORES = BiometricManager.Authenticators.BIOMETRIC_WEAK;

    private boolean puedeAutenticar() {
        return BiometricManager.from(getContext()).canAuthenticate(AUTENTICADORES)
            == BiometricManager.BIOMETRIC_SUCCESS;
    }

    // Android 11 o más: si la huella o la cara fallan, el celular también puede confirmar con su propio bloqueo (PIN, patrón o clave).
    private boolean puedeConBloqueoDelCelular() {
        return Build.VERSION.SDK_INT >= 30
            && BiometricManager.from(getContext()).canAuthenticate(
                AUTENTICADORES | BiometricManager.Authenticators.DEVICE_CREDENTIAL) == BiometricManager.BIOMETRIC_SUCCESS;
    }

    private String motivoNoDisponible() {
        switch (BiometricManager.from(getContext()).canAuthenticate(AUTENTICADORES)) {
            case BiometricManager.BIOMETRIC_SUCCESS: return "";
            case BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED: return "sin_registrar";
            case BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE: return "sin_sensor";
            case BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE: return "no_listo";
            case BiometricManager.BIOMETRIC_ERROR_SECURITY_UPDATE_REQUIRED: return "actualizar";
            default: return "otro";
        }
    }

    @PluginMethod
    public void disponible(PluginCall call) {
        boolean disponible = false;
        String motivo = "otro";
        boolean bloqueo = false;
        try {
            disponible = puedeAutenticar();
            motivo = motivoNoDisponible();
        } catch (Exception | LinkageError e) {
            // El PIN sigue disponible.
        }
        try {
            bloqueo = puedeConBloqueoDelCelular();
        } catch (Exception | LinkageError e) {
            // Sin esta ayuda solo se usa la huella o la cara.
        }
        JSObject resultado = new JSObject();
        resultado.put("disponible", disponible);
        resultado.put("motivo", motivo);
        resultado.put("bloqueo", bloqueo);
        call.resolve(resultado);
    }

    // Para revisar qué trae el celular: sensores declarados y qué responde Android para cada tipo.
    @PluginMethod
    public void diagnostico(PluginCall call) {
        JSObject r = new JSObject();
        try {
            PackageManager pm = getContext().getPackageManager();
            r.put("android", Build.VERSION.SDK_INT);
            r.put("sensorHuella", pm.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT));
            r.put("sensorCara", Build.VERSION.SDK_INT >= 29 && pm.hasSystemFeature("android.hardware.biometrics.face"));
            BiometricManager m = BiometricManager.from(getContext());
            r.put("fuerte", m.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG));
            r.put("debil", m.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK));
        } catch (Exception | LinkageError e) {
            r.put("error", true);
        }
        call.resolve(r);
    }

    @PluginMethod
    public void verificar(PluginCall call) {
        try {
            FragmentActivity actividad = getActivity();
            if (actividad == null) {
                call.reject("No se pudo abrir la verificación.", "error");
                return;
            }
            actividad.runOnUiThread(() -> verificarEnPantalla(actividad, call));
        } catch (Exception | LinkageError e) {
            call.reject("No se pudo abrir la verificación.", "error");
        }
    }

    private void verificarEnPantalla(FragmentActivity actividad, PluginCall call) {
        try {
            // BiometricPrompt agrega su pantalla con commitAllowingStateLoss: no hace falta rechazar si el estado ya se guardó.
            if (actividad.isFinishing() || actividad.isDestroyed()) {
                call.reject("No se pudo abrir la verificación.", "error");
                return;
            }
            boolean conBloqueo = Boolean.TRUE.equals(call.getBoolean("conBloqueo", false));
            int autenticadores = AUTENTICADORES;
            if (conBloqueo && puedeConBloqueoDelCelular()) {
                autenticadores = AUTENTICADORES | BiometricManager.Authenticators.DEVICE_CREDENTIAL;
            } else if (!puedeAutenticar()) {
                call.reject("La huella o la cara no están disponibles.", "no_disponible");
                return;
            }
            boolean sinBotonPin = (autenticadores & BiometricManager.Authenticators.DEVICE_CREDENTIAL) != 0;
            String titulo = call.getString("titulo", "Abre NOVA");
            String subtitulo = call.getString("subtitulo", "");
            BiometricPrompt.PromptInfo.Builder info = new BiometricPrompt.PromptInfo.Builder()
                .setTitle(titulo == null || titulo.trim().isEmpty() ? "Abre NOVA" : titulo)
                .setAllowedAuthenticators(autenticadores);
            if (!sinBotonPin) info.setNegativeButtonText("Usar PIN");
            if (subtitulo != null && !subtitulo.trim().isEmpty()) info.setSubtitle(subtitulo);
            BiometricPrompt prompt = new BiometricPrompt(actividad, ContextCompat.getMainExecutor(actividad),
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult resultado) {
                        JSObject respuesta = new JSObject();
                        respuesta.put("ok", true);
                        call.resolve(respuesta);
                    }

                    @Override
                    public void onAuthenticationError(int codigo, CharSequence mensaje) {
                        switch (codigo) {
                            case BiometricPrompt.ERROR_NEGATIVE_BUTTON:
                            case BiometricPrompt.ERROR_USER_CANCELED:
                            case BiometricPrompt.ERROR_CANCELED:
                                call.reject("Verificación cancelada.", "cancelado");
                                break;
                            case BiometricPrompt.ERROR_LOCKOUT:
                            case BiometricPrompt.ERROR_LOCKOUT_PERMANENT:
                                call.reject("Demasiados intentos. Usa tu PIN.", "bloqueado");
                                break;
                            case BiometricPrompt.ERROR_HW_UNAVAILABLE:
                            case BiometricPrompt.ERROR_HW_NOT_PRESENT:
                            case BiometricPrompt.ERROR_NO_BIOMETRICS:
                            case BiometricPrompt.ERROR_SECURITY_UPDATE_REQUIRED:
                                call.reject("La huella o la cara no están disponibles.", "no_disponible");
                                break;
                            default:
                                call.reject("No se pudo verificar. Usa tu PIN.", "error");
                        }
                    }
                });
            prompt.authenticate(info.build());
        } catch (Exception | LinkageError e) {
            call.reject("No se pudo abrir la verificación.", "error");
        }
    }
}
