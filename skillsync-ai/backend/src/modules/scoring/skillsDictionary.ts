/**
 * Canonical skill vocabulary + aliases the extraction stage matches against.
 * A real deployment would swap this (and the regex extraction in
 * extraction.ts) for an LLM tool call — the pipeline stage boundary is
 * deliberately kept the same shape so that swap is a single-function change,
 * not a rewrite. See README "Design decisions" for the trade-off.
 */
export const SKILL_ALIASES: Record<string, string[]> = {
  JavaScript: ["javascript", "js", "es6", "ecmascript"],
  TypeScript: ["typescript", "ts"],
  React: ["react", "react.js", "reactjs"],
  "Node.js": ["node", "node.js", "nodejs"],
  Python: ["python", "py"],
  Java: ["java"],
  "C#": ["c#", "csharp", ".net", "dotnet"],
  SQL: ["sql", "postgresql", "postgres", "mysql", "mssql"],
  AWS: ["aws", "amazon web services", "ec2", "s3", "lambda"],
  Docker: ["docker", "containeriz"],
  Kubernetes: ["kubernetes", "k8s"],
  GraphQL: ["graphql"],
  "REST APIs": ["rest api", "restful", "rest apis"],
  MongoDB: ["mongodb", "mongo"],
  Redis: ["redis"],
  "CI/CD": ["ci/cd", "continuous integration", "continuous deployment", "jenkins", "github actions"],
  Terraform: ["terraform", "iac", "infrastructure as code"],
  "Machine Learning": ["machine learning", "ml", "tensorflow", "pytorch", "scikit"],
  Angular: ["angular"],
  "Vue.js": ["vue", "vue.js", "vuejs"],
  "Express.js": ["express", "express.js"],
};

export const KNOWN_LOCATIONS = [
  "Remote",
  "New York, NY",
  "San Francisco, CA",
  "Austin, TX",
  "Chicago, IL",
  "Seattle, WA",
  "Boston, MA",
  "Denver, CO",
  "Atlanta, GA",
];
