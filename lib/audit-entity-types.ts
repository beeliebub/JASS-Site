/**
 * Entity types supported by the audit log. Kept free of server-only imports so
 * client admin surfaces can use the same filter union without pulling in
 * filesystem or database dependencies.
 */
export const AUDIT_ENTITY_TYPES = [
  "Page",
  "Block",
  "NavItem",
  "CustomTheme",
  "User",
  "ResourcePack",
  "SiteSettings",
  "UploadedImage",
  "Tag",
  "BlockDefinition",
  "Feature",
  "RuleSection",
  "Rule",
  "Post",
  "ContentBlock",
  "WikiKey",
] as const;

export type AuditEntityType = (typeof AUDIT_ENTITY_TYPES)[number];

/**
 * Entries about accounts and keys are for owners, like the pages that manage
 * them: an ADMIN can neither list nor undo them. The list route, the undo
 * route and the filter on the audit page all take the answer from here.
 */
const OWNER_ONLY: readonly AuditEntityType[] = ["User", "WikiKey"];

export const OWNER_ONLY_AUDIT_ENTITY_TYPES: readonly string[] = OWNER_ONLY;
