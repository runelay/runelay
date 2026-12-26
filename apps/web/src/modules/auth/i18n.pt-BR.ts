export const authMessages = {
  signin: {
    title: "Entrar",
    description: "Suas conexões ficam aqui, iguais em todos os agentes.",
    submit: "Entrar",
    switchPrompt: "Primeira vez?",
    switch: "Criar conta",
  },
  signup: {
    title: "Criar conta",
    description: "A primeira conta vira a dona deste runelay.",
    submit: "Criar conta",
    switchPrompt: "Já tem conta?",
    switch: "Entrar",
  },
  setup: {
    title: "Configure seu runelay",
    description: "Crie a conta dona. Ela administra conexões, memória e chaves deste servidor.",
    submit: "Criar conta dona",
    switchPrompt: "",
    switch: "",
  },
  fallbackError: "O servidor não respondeu. Tente de novo em instantes.",
  wait: {
    network: "Muitas tentativas a partir desta rede. Tente de novo em {time}.",
    networkShort: "Muitas tentativas a partir desta rede. Espere para tentar de novo.",
    account: "Muitas tentativas nesta conta. Tente de novo em {time}.",
    accountShort: "Muitas tentativas nesta conta. Espere para tentar de novo.",
  },
  fields: {
    name: "Nome",
    email: "E-mail",
    setupToken: "Código de acesso do servidor",
    setupTokenHint: "Quem instalou o runelay recebeu este código no fim da instalação. Pode colar o link inteiro.",
    password: "Senha",
    passwordHint: "Pelo menos 8 caracteres.",
  },
  serverErrors: {
    wrongCredentials: "E-mail ou senha incorretos.",
    emailTaken: "Já existe uma conta com este e-mail. Entre com ela ou use outro.",
    invalidEmail: "Confira o e-mail digitado.",
    passwordTooLong: "Esta senha é longa demais.",
    signupClosed: "Os cadastros estão fechados. Peça acesso a quem administra este runelay.",
    setupTokenRequired:
      "Para criar a primeira conta, cole o código de acesso do servidor que apareceu no fim da instalação.",
  },
};
