import { promises as fs } from "node:fs"
import { join, basename } from "node:path"

import { parseFrontmatter } from "./utils/frontmatter.js"
import { getClaudeConfigDir, getOpenCodeConfigDir } from "./utils/config-dir.js"
import { resolveSymlinkAsync, isMarkdownFile } from "./utils/file-utils.js"
import type { SkillScope, SkillMetadata, LoadedSkill, CommandDefinition } from "./types.js"

/**
 * Parse a single SKILL.md file into a LoadedSkill.
 *
 * @param skillPath - Absolute path to the .md file
 * @param resolvedPath - Resolved directory for the skill (base dir in template)
 * @param defaultName - Fallback name if frontmatter has no name field
 * @param scope - Which directory scope this skill was loaded from
 */
async function loadSkillFromPath(
  skillPath: string,
  resolvedPath: string,
  defaultName: string,
  scope: SkillScope,
): Promise<LoadedSkill | null> {
  try {
    const content = await fs.readFile(skillPath, "utf-8")
    const { data, body } = parseFrontmatter<SkillMetadata>(content)

    const skillName = data.name || defaultName

    const templateContent = `<skill-instruction>
Base directory for this skill: ${resolvedPath}/
File references (@path) in this skill are relative to this directory.

${body.trim()}
</skill-instruction>

<user-request>
$ARGUMENTS
</user-request>`

    const definition: CommandDefinition = {
      description: data.description ? `(${scope} - Skill) ${data.description}` : undefined,
      template: templateContent,
      model: sanitizeModel(data.model, scope),
      agent: data.agent,
      subtask: data.subtask,
    }

    return {
      name: skillName,
      path: skillPath,
      resolvedPath,
      definition,
      scope,
    }
  } catch {
    return null
  }
}

/**
 * Sanitize model field based on scope.
 * Claude Code scope skills drop the model field (let OpenCode decide).
 * OpenCode scope skills pass through the model field as-is.
 */
function sanitizeModel(model: unknown, scope: SkillScope): string | undefined {
  if (scope === "user" || scope === "project") {
    // Claude Code paths — drop model to let OpenCode decide
    return undefined
  }
  if (typeof model === "string" && model.trim().length > 0) {
    return model.trim()
  }
  return undefined
}

/**
 * Scan a single directory for skills.
 *
 * Supports three patterns:
 *   1. Directory with SKILL.md inside
 *   2. Directory with <dirname>.md inside
 *   3. Standalone .md file at the top level
 */
async function loadSkillsFromDir(
  skillsDir: string,
  scope: SkillScope,
): Promise<LoadedSkill[]> {
  const entries = await fs.readdir(skillsDir, { withFileTypes: true }).catch(() => [])
  const skills: LoadedSkill[] = []

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue

    const entryPath = join(skillsDir, entry.name)

    // Pattern 1 & 2: Directory (or symlink to directory)
    if (entry.isDirectory() || entry.isSymbolicLink()) {
      const resolvedPath = await resolveSymlinkAsync(entryPath)
      const dirName = entry.name

      // Try SKILL.md first
      const skillMdPath = join(resolvedPath, "SKILL.md")
      try {
        await fs.access(skillMdPath)
        const skill = await loadSkillFromPath(skillMdPath, resolvedPath, dirName, scope)
        if (skill) skills.push(skill)
        continue
      } catch {
        // SKILL.md not found, try <dirname>.md
      }

      // Fallback: <dirname>.md
      const namedMdPath = join(resolvedPath, `${dirName}.md`)
      try {
        await fs.access(namedMdPath)
        const skill = await loadSkillFromPath(namedMdPath, resolvedPath, dirName, scope)
        if (skill) skills.push(skill)
      } catch {
        // No skill file found in this directory
      }

      continue
    }

    // Pattern 3: Standalone .md file
    if (isMarkdownFile(entry)) {
      const skillName = basename(entry.name, ".md")
      const skill = await loadSkillFromPath(entryPath, skillsDir, skillName, scope)
      if (skill) skills.push(skill)
    }
  }

  return skills
}

// ─── Public discovery functions ─────────────────────────────────────────────

/**
 * Discover skills from ~/.claude/skills/ (user scope).
 */
export async function discoverUserClaudeSkills(): Promise<LoadedSkill[]> {
  const dir = join(getClaudeConfigDir(), "skills")
  return loadSkillsFromDir(dir, "user")
}

/**
 * Discover skills from .claude/skills/ (project scope).
 */
export async function discoverProjectClaudeSkills(projectDir: string): Promise<LoadedSkill[]> {
  const dir = join(projectDir, ".claude", "skills")
  return loadSkillsFromDir(dir, "project")
}

/**
 * Discover skills from ~/.config/opencode/skills/ (opencode global scope).
 */
export async function discoverOpencodeGlobalSkills(): Promise<LoadedSkill[]> {
  const dir = join(getOpenCodeConfigDir(), "skills")
  return loadSkillsFromDir(dir, "opencode-global")
}

/**
 * Discover skills from .opencode/skills/ (opencode project scope).
 */
export async function discoverOpencodeProjectSkills(projectDir: string): Promise<LoadedSkill[]> {
  const dir = join(projectDir, ".opencode", "skills")
  return loadSkillsFromDir(dir, "opencode-project")
}

/**
 * Discover skills from all 4 directories in parallel.
 *
 * @param projectDir - The project root directory (typically ctx.directory)
 * @returns All discovered skills, unmerged (caller should use mergeSkills)
 */
export async function discoverAllSkills(projectDir: string): Promise<LoadedSkill[]> {
  const [userSkills, projectSkills, globalSkills, opcProjectSkills] = await Promise.all([
    discoverUserClaudeSkills(),
    discoverProjectClaudeSkills(projectDir),
    discoverOpencodeGlobalSkills(),
    discoverOpencodeProjectSkills(projectDir),
  ])

  return [...userSkills, ...projectSkills, ...globalSkills, ...opcProjectSkills]
}
