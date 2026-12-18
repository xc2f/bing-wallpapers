export const apiCatalog = {
  path: "/.well-known/api-catalog",
  type: "application/linkset+json",
  contentType: 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
};
export const apiDescription = { path: "/openapi.json", type: "application/json" };
export const apiDocumentation = { path: "/api-guide.txt", type: "text/plain" };
export const llmsDocument = { path: "/llms.txt", type: "text/plain" };

export const apiDiscoveryLinks = [
  `<${apiCatalog.path}>; rel="api-catalog"; type="${apiCatalog.type}"`,
  `<${apiDescription.path}>; rel="service-desc describedby"; type="${apiDescription.type}"`,
  `<${apiDocumentation.path}>; rel="service-doc"; type="${apiDocumentation.type}"`,
  `<${llmsDocument.path}>; rel="describedby"; type="${llmsDocument.type}"`,
].join(", ");
