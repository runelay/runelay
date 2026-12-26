export const OPENAPI_MESSAGES = {
  status: (status: number) =>
    `O endereço da especificação respondeu HTTP ${status}. Confira se ele aponta para o arquivo da especificação, como /openapi.json.`,
  unreadable: "A especificação não é um JSON ou YAML válido.",
  notSpec:
    "O conteúdo recebido não é uma especificação OpenAPI: falta a versão em openapi ou swagger, ou a lista de paths. Confira se o endereço aponta para o arquivo da especificação, como /openapi.json.",
  malformed:
    "A especificação não tem nenhuma operação válida: os itens de paths estão malformados. Cada caminho precisa ser um objeto com operações como get ou post.",
};
