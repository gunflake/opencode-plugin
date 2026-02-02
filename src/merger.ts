import type { LoadedSkill, LoadedCommand, CommandDefinition } from "./types.js"
import { SCOPE_PRIORITY } from "./types.js"

// ─── Skills ─────────────────────────────────────────────────────────────────

/**
 * Merge skills from all scopes using priority-based resolution.
 *
 * When multiple scopes define a skill with the same name,
 * the higher-priority scope wins:
 *   user(1) < opencode-global(2) < project(3) < opencode-project(4)
 *
 * @param skills - All discovered skills from discoverAllSkills()
 * @returns Deduplicated skills with higher-priority scopes winning
 */
export function mergeSkills(skills: LoadedSkill[]): LoadedSkill[] {
  const skillMap = new Map<string, LoadedSkill>()

  for (const skill of skills) {
    const existing = skillMap.get(skill.name)
    if (!existing || SCOPE_PRIORITY[skill.scope] > SCOPE_PRIORITY[existing.scope]) {
      skillMap.set(skill.name, skill)
    }
  }

  return Array.from(skillMap.values())
}

/**
 * Convert merged skills to a Record suitable for config.command.
 */
export function skillsToCommands(
  skills: LoadedSkill[],
): Record<string, CommandDefinition> {
  const result: Record<string, CommandDefinition> = {}
  for (const skill of skills) {
    result[skill.name] = skill.definition
  }
  return result
}

// ─── Commands ───────────────────────────────────────────────────────────────

/**
 * Merge commands from all scopes using priority-based resolution.
 *
 * Same priority logic as skills:
 *   user(1) < opencode-global(2) < project(3) < opencode-project(4)
 *
 * @param commands - All discovered commands from discoverAllCommands()
 * @returns Deduplicated commands with higher-priority scopes winning
 */
export function mergeCommands(commands: LoadedCommand[]): LoadedCommand[] {
  const commandMap = new Map<string, LoadedCommand>()

  for (const cmd of commands) {
    const existing = commandMap.get(cmd.name)
    if (!existing || SCOPE_PRIORITY[cmd.scope] > SCOPE_PRIORITY[existing.scope]) {
      commandMap.set(cmd.name, cmd)
    }
  }

  return Array.from(commandMap.values())
}

/**
 * Convert merged commands to a Record suitable for config.command.
 */
export function commandsToRecord(
  commands: LoadedCommand[],
): Record<string, CommandDefinition> {
  const result: Record<string, CommandDefinition> = {}
  for (const cmd of commands) {
    result[cmd.name] = cmd.definition
  }
  return result
}
