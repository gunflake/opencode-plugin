/**
 * Scope determines the source directory and merge priority of a skill.
 * Higher priority scopes override lower ones when skill names collide.
 *
 * Priority order (lowest → highest):
 *   user(1) → opencode-global(2) → project(3) → opencode-project(4)
 */
export type SkillScope = "user" | "project" | "opencode-global" | "opencode-project"

/**
 * YAML frontmatter metadata extracted from SKILL.md files.
 */
export interface SkillMetadata {
  name?: string
  description?: string
  model?: string
  agent?: string
  subtask?: boolean
  "argument-hint"?: string
  "allowed-tools"?: string | string[]
}

/**
 * A skill that has been loaded from the filesystem.
 */
export interface LoadedSkill {
  /** Skill identifier (derived from filename or frontmatter name) */
  name: string
  /** Absolute path to the SKILL.md file */
  path?: string
  /** Resolved directory containing the skill (symlinks resolved) */
  resolvedPath?: string
  /** OpenCode-compatible command definition */
  definition: CommandDefinition
  /** Which directory scope this skill was loaded from */
  scope: SkillScope
}

/**
 * OpenCode slash command definition.
 * Skills are registered as slash commands via config.command.
 */
export interface CommandDefinition {
  description?: string
  template: string
  agent?: string
  model?: string
  subtask?: boolean
}

/** Scope priority for merge resolution. Higher number wins. */
export const SCOPE_PRIORITY: Record<SkillScope, number> = {
  user: 1,
  "opencode-global": 2,
  project: 3,
  "opencode-project": 4,
}
