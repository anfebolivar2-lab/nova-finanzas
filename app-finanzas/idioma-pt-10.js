(function (Idioma) {
  "use strict";
  if (!Idioma) return;
  Idioma.agregar("pt", {
    "Revisando tu celular…": "Verificando seu celular…",
    "Tu celular no tiene huella ni cara registrada. Regístrala en los Ajustes del celular (Seguridad) y vuelve a NOVA.": "Seu celular não tem digital nem rosto cadastrados. Cadastre nas Configurações do celular (Segurança) e volte ao NOVA.",
    "Este celular no tiene lector de huella ni de cara que NOVA pueda usar.": "Este celular não tem leitor de digital nem de rosto que o NOVA possa usar.",
    "El lector del celular no está listo ahora. Inténtalo de nuevo en un momento.": "O leitor do celular não está pronto agora. Tente de novo em instantes.",
    "Tu celular necesita una actualización de seguridad para usar la huella.": "Seu celular precisa de uma atualização de segurança para usar a digital.",
    "NOVA no pudo usar la huella de este celular. Revisa que tengas una registrada en los Ajustes del celular.": "O NOVA não conseguiu usar a digital deste celular. Confira se há uma cadastrada nas Configurações do celular.",
    "Demasiados intentos. Usa tu PIN y prueba más tarde.": "Muitas tentativas. Use seu PIN e tente mais tarde.",
    "La huella o la cara no están disponibles ahora. Revisa que tengas una registrada en el celular.": "A digital ou o rosto não estão disponíveis agora. Confira se há uma cadastrada no celular.",
    "No se pudo verificar la huella. Inténtalo otra vez.": "Não foi possível verificar a digital. Tente de novo."
  });
})(typeof window !== "undefined" ? window.NovaIdioma : require("./idioma.js"));
