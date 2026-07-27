import type { EvolutionDomain } from '../types.js';
import type { CandidateReason } from './types.js';

/** Architecture / domain path patterns (优化.md 第二层). */
const PATTERNS: Array<{
  domain: EvolutionDomain;
  label: string;
  points: number;
  regex: RegExp;
}> = [
  {
    domain: 'database',
    label: 'Database Decision',
    points: 40,
    regex:
      /(schema\.prisma|\/migrations?\/|\/models?\/|\/repositories?\/|database\.(ts|js|py)|drizzle\.config|typeorm|sequelize)/i,
  },
  {
    domain: 'authentication',
    label: 'Security Decision',
    points: 40,
    regex: /(\/auth\/|\/middleware\/|\/jwt\/|\/oauth\/|permission|passport|next-auth|clerk)/i,
  },
  {
    domain: 'deployment',
    label: 'Infrastructure Decision',
    points: 30,
    regex:
      /(Dockerfile|docker-compose|\/k8s\/|kubernetes|terraform|\.tf$|fly\.toml|render\.yaml|vercel\.json)/i,
  },
  {
    domain: 'api_contract',
    label: 'API Contract Decision',
    points: 30,
    regex: /(\/api\/|openapi|swagger|\.proto$|graphql|trpc|\/routes?\/|controller)/i,
  },
  {
    domain: 'architecture',
    label: 'Architecture Decision',
    points: 35,
    regex: /(architecture|\/core\/|\/domain\/|hexagonal|clean-arch|\/adapters?\/)/i,
  },
  {
    domain: 'security',
    label: 'Security Decision',
    points: 40,
    regex: /(\/security\/|csrf|cors|helmet|rate-?limit|encrypt|vault)/i,
  },
  {
    domain: 'cache',
    label: 'Cache Decision',
    points: 20,
    regex: /(redis|ioredis|memcached|\/cache\/)/i,
  },
  {
    domain: 'config',
    label: 'Config Decision',
    points: 15,
    regex: /(\.env|tsconfig\.json|vite\.config|next\.config|webpack\.config)/i,
  },
];

const CORE_DEP_NAMES =
  /^(pg|postgres|postgresql|mysql|mongodb|mongoose|redis|ioredis|prisma|@prisma\/client|passport|jsonwebtoken|jose|next-auth|@auth\/|dockerode|k8s-)/i;

export interface PatternHit {
  domain: EvolutionDomain;
  label: string;
  points: number;
  matched: string[];
}

/** Detect architecture patterns from changed file paths. */
export function detectArchitecturePatterns(files: string[]): {
  hits: PatternHit[];
  points: number;
  reasons: CandidateReason[];
  primaryDomain?: EvolutionDomain;
} {
  const hits: PatternHit[] = [];
  const reasons: CandidateReason[] = [];
  let points = 0;
  let primaryDomain: EvolutionDomain | undefined;
  let primaryPoints = 0;

  for (const pattern of PATTERNS) {
    const matched = files.filter((f) => pattern.regex.test(f.replace(/\\/g, '/')));
    if (!matched.length) {
      continue;
    }
    hits.push({
      domain: pattern.domain,
      label: pattern.label,
      points: pattern.points,
      matched: matched.slice(0, 6),
    });
    points += pattern.points;
    reasons.push({
      code: 'architecture_pattern',
      detail: `${pattern.label} (${matched.slice(0, 3).join(', ')})`,
      points: pattern.points,
    });
    if (pattern.points > primaryPoints) {
      primaryPoints = pattern.points;
      primaryDomain = pattern.domain;
    }
  }

  return { hits, points, reasons, primaryDomain };
}

/**
 * Dependency layer (优化.md 第三层) — +20 when core deps newly added.
 * Does NOT fire on existing project-state signals alone (avoids false positives).
 */
export function scoreDependencySignals(
  files: string[],
  _signals: string[] = [],
  addedCoreDeps: string[] = [],
): {
  points: number;
  reasons: CandidateReason[];
} {
  const touchedPkg = files.some((f) => /package\.json$|pnpm-lock|yarn\.lock|package-lock/i.test(f));
  const coreAdds = addedCoreDeps.filter((d) => CORE_DEP_NAMES.test(d));

  if (coreAdds.length > 0) {
    return {
      points: 20,
      reasons: [
        {
          code: 'dependency',
          detail: `Core dependency added: ${coreAdds.slice(0, 4).join(', ')}`,
          points: 20,
        },
      ],
    };
  }

  // Manifest touched without identifiable new core dep — weaker observe signal only
  if (touchedPkg) {
    return {
      points: 10,
      reasons: [
        {
          code: 'dependency',
          detail: 'Package manifest changed (no new core dependency detected yet)',
          points: 10,
        },
      ],
    };
  }

  return { points: 0, reasons: [] };
}

/** Names of packages that match CORE_DEP_NAMES. */
export function listCoreDependencyNames(deps: Record<string, string> | string[]): string[] {
  const keys = Array.isArray(deps) ? deps : Object.keys(deps);
  return keys.filter((k) => CORE_DEP_NAMES.test(k));
}

/** Diff previous vs current deps → newly added core packages. */
export function detectAddedCoreDeps(
  previousDeps: Record<string, string> | string[] | null | undefined,
  currentDeps: Record<string, string> | string[] | null | undefined,
): string[] {
  const prev = new Set(
    (Array.isArray(previousDeps) ? previousDeps : Object.keys(previousDeps ?? {})).map((k) =>
      k.toLowerCase(),
    ),
  );
  const curr = Array.isArray(currentDeps) ? currentDeps : Object.keys(currentDeps ?? {});
  return curr.filter((k) => CORE_DEP_NAMES.test(k) && !prev.has(k.toLowerCase()));
}
