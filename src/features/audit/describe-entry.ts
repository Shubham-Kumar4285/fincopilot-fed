import type { AuditLogEntry } from "./api";

type State = Record<string, unknown> | null | undefined;

const ROLE: Record<string, string> = { owner: "owner", admin: "admin", member: "member" };

const str = (state: State, key: string): string | undefined => {
  const value = state?.[key];
  return typeof value === "string" ? value : undefined;
};
const role = (state: State) => ROLE[str(state, "role") ?? ""] ?? "member";

/** One readable sentence per action, without the actor ("renamed the workspace to …"). */
export function describeEntry(entry: AuditLogEntry): string {
  const { before_state: before, after_state: after } = entry;
  switch (entry.action) {
    case "org.created":
      return "created the workspace";
    case "org.updated": {
      const fields = Object.keys(after ?? {});
      if (fields.length === 1 && fields[0] === "name") {
        return `renamed the workspace from “${str(before, "name") ?? ""}” to “${str(after, "name") ?? ""}”`;
      }
      return "updated workspace settings";
    }
    case "org.deleted":
      return str(after, "deletion_reason") === "account_deleted"
        ? "deleted the workspace along with their account"
        : "deleted the workspace";
    case "org.restored":
      return "restored the workspace";
    case "org.ownership_transferred":
      return "transferred ownership of the workspace";
    case "member.joined":
      return `joined as ${role(after)}`;
    case "member.left":
      return "left the workspace";
    case "member.removed":
      return `removed a ${role(before)}`;
    case "member.role_changed":
      return `changed a member's role from ${role(before)} to ${role(after)}`;
    case "invite.created":
      return `invited ${str(after, "email") ?? "someone"} as ${role(after)}`;
    case "invite.declined":
      return "declined an invite";
    case "invite.cancelled":
      return `cancelled the invite for ${str(before, "email") ?? "someone"}`;
    default:
      return entry.action;
  }
}
