import type { LoadedSkill, CommandDefinition } from "./types.js"
import { SCOPE_PRIORITY } from "./types.js"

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
 *
 * Strips internal fields (name from definition is not part of OpenCode's
 * command schema) and returns a clean key→definition map.
 *
 * @param skills - Merged skills from mergeSkills()
 * @returns Record keyed by skill name, with OpenCode CommandDefinition values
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
