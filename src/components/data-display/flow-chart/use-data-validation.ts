import { computed, type MaybeRef, toValue } from "vue";
import type {
  FlowNode,
  FlowConnection,
  ValidationRule,
  ValidationResult,
  ValidationIssue,
  NodeValidationRule,
  ConnectionValidationRule,
  GraphValidationRule,
} from "./types";

/** Options for the data validation composable */
export interface DataValidationOptions {
  /** Validation rules to apply */
  rules?: MaybeRef<ValidationRule[]>;
  /** Whether validation is enabled (default: true) */
  enabled?: MaybeRef<boolean>;
  /** Debounce in ms for validation during drag (default: 0) */
  debounce?: number;
}

/**
 * Checks if a node has a valid label (non-empty string)
 */
function isValidLabel(node: FlowNode): boolean {
  return typeof node.label === "string" && node.label.trim().length > 0;
}

/**
 * Checks if a node is within reasonable canvas bounds
 */
function isValidPosition(node: FlowNode): boolean {
  return (
    Number.isFinite(node.x) &&
    Number.isFinite(node.y) &&
    node.x >= -10000 &&
    node.x <= 10000 &&
    node.y >= -10000 &&
    node.y <= 10000
  );
}

/**
 * Checks if a node has valid dimensions
 */
function isValidSize(node: FlowNode): boolean {
  if (node.type === "circle") {
    return !node.radius || node.radius > 0;
  }
  return (!node.width || node.width > 0) && (!node.height || node.height > 0);
}

/**
 * Checks for self-connection
 */
function isSelfConnection(conn: FlowConnection): boolean {
  return conn.from === conn.to;
}

/**
 * Checks for duplicate connections
 */
function isDuplicateConnection(conn: FlowConnection, allConnections: FlowConnection[]): boolean {
  return allConnections.some(
    (other) =>
      other.id !== conn.id &&
      other.from === conn.from &&
      other.to === conn.to &&
      other.fromPort === conn.fromPort &&
      other.toPort === conn.toPort,
  );
}

/**
 * Checks if a node is an orphan (no connections)
 */
function isOrphanNode(nodeId: string, connections: FlowConnection[]): boolean {
  return !connections.some((c) => c.from === nodeId || c.to === nodeId);
}

/**
 * Detects cycles in the graph using DFS
 */
function hasCycles(nodes: FlowNode[], connections: FlowConnection[]): boolean {
  const adjacency = new Map<string, string[]>();
  for (const node of nodes) {
    adjacency.set(node.id, []);
  }
  for (const conn of connections) {
    const neighbors = adjacency.get(conn.from);
    if (neighbors) {
      neighbors.push(conn.to);
    }
  }

  const WHITE = 0;
  const GRAY = 1;
  const BLACK = 2;
  const colors = new Map<string, number>();
  for (const node of nodes) {
    colors.set(node.id, WHITE);
  }

  function dfs(u: string): boolean {
    colors.set(u, GRAY);
    const neighbors = adjacency.get(u) ?? [];
    for (const v of neighbors) {
      const color = colors.get(v);
      if (color === GRAY) return true;
      if (color === WHITE && dfs(v)) return true;
    }
    colors.set(u, BLACK);
    return false;
  }

  for (const node of nodes) {
    if (colors.get(node.id) === WHITE) {
      if (dfs(node.id)) return true;
    }
  }
  return false;
}

/**
 * Checks if the graph is fully connected
 */
function isConnected(nodes: FlowNode[], connections: FlowConnection[]): boolean {
  if (nodes.length <= 1) return true;

  const adjacency = new Map<string, string[]>();
  for (const node of nodes) {
    adjacency.set(node.id, []);
  }
  for (const conn of connections) {
    const neighbors = adjacency.get(conn.from);
    if (neighbors) neighbors.push(conn.to);
    const reverseNeighbors = adjacency.get(conn.to);
    if (reverseNeighbors) reverseNeighbors.push(conn.from);
  }

  const visited = new Set<string>();
  const queue = [nodes[0]!.id];
  visited.add(nodes[0]!.id);

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const neighbor of adjacency.get(current) ?? []) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push(neighbor);
      }
    }
  }

  return visited.size === nodes.length;
}

/**
 * Counts connections for a node
 */
function countConnections(nodeId: string, connections: FlowConnection[]): number {
  return connections.filter((c) => c.from === nodeId || c.to === nodeId).length;
}

/**
 * Creates a new data validation composable
 */
export function useDataValidation(
  nodes: MaybeRef<FlowNode[]>,
  connections: MaybeRef<FlowConnection[]>,
  options: DataValidationOptions = {},
) {
  const { rules = [], enabled = true } = options;

  /** Execute a single node rule */
  function executeNodeRule(
    rule: NodeValidationRule,
    nodesArr: FlowNode[],
    connsArr: FlowConnection[],
  ): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const targetNodes = rule.nodeTypes
      ? nodesArr.filter((n) => rule.nodeTypes!.includes(n.type ?? "rect"))
      : nodesArr;

    for (const node of targetNodes) {
      let valid = true;
      switch (rule.ruleType) {
        case "required-label":
          valid = isValidLabel(node);
          break;
        case "valid-position":
          valid = isValidPosition(node);
          break;
        case "valid-size":
          valid = isValidSize(node);
          break;
        case "valid-connections": {
          const count = countConnections(node.id, connsArr);
          valid = count > 0;
          break;
        }
        case "no-overlap": {
          // Simple AABB overlap check
          const w1 = node.width || 120;
          const h1 = node.height || 60;
          valid = !nodesArr.some((other) => {
            if (other.id === node.id) return false;
            const w2 = other.width || 120;
            const h2 = other.height || 60;
            return !(
              node.x + w1 <= other.x ||
              other.x + w2 <= node.x ||
              node.y + h1 <= other.y ||
              other.y + h2 <= node.y
            );
          });
          break;
        }
        case "custom":
          if (rule.validate) {
            valid = rule.validate(node, nodesArr, connsArr);
          }
          break;
      }

      if (!valid) {
        issues.push({
          ruleId: rule.id,
          severity: rule.severity ?? "error",
          message: rule.message ?? `Node "${node.label}" failed rule "${rule.name}"`,
          target: "node",
          targetId: node.id,
        });
      }
    }
    return issues;
  }

  /** Execute a single connection rule */
  function executeConnectionRule(
    rule: ConnectionValidationRule,
    nodesArr: FlowNode[],
    connsArr: FlowConnection[],
  ): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    for (const conn of connsArr) {
      let valid = true;
      switch (rule.ruleType) {
        case "valid-endpoints": {
          const fromExists = nodesArr.some((n) => n.id === conn.from);
          const toExists = nodesArr.some((n) => n.id === conn.to);
          valid = fromExists && toExists;
          break;
        }
        case "no-self-connection":
          valid = !isSelfConnection(conn);
          break;
        case "no-duplicate":
          valid = !isDuplicateConnection(conn, connsArr);
          break;
        case "max-connections": {
          const max = rule.maxConnections ?? 10;
          const fromCount = connsArr.filter((c) => c.from === conn.from).length;
          const toCount = connsArr.filter((c) => c.to === conn.to).length;
          valid = fromCount <= max && toCount <= max;
          break;
        }
        case "custom":
          if (rule.validate) {
            valid = rule.validate(conn, nodesArr, connsArr);
          }
          break;
      }

      if (!valid) {
        issues.push({
          ruleId: rule.id,
          severity: rule.severity ?? "error",
          message:
            rule.message ?? `Connection "${conn.label || conn.id}" failed rule "${rule.name}"`,
          target: "connection",
          targetId: conn.id,
        });
      }
    }
    return issues;
  }

  /** Execute a single graph rule */
  function executeGraphRule(
    rule: GraphValidationRule,
    nodesArr: FlowNode[],
    connsArr: FlowConnection[],
  ): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    let valid = true;

    switch (rule.ruleType) {
      case "no-orphan-nodes":
        valid = !nodesArr.some((n) => isOrphanNode(n.id, connsArr));
        if (!valid) {
          const orphans = nodesArr.filter((n) => isOrphanNode(n.id, connsArr));
          for (const orphan of orphans) {
            issues.push({
              ruleId: rule.id,
              severity: rule.severity ?? "warning",
              message: rule.message ?? `Node "${orphan.label}" has no connections`,
              target: "node",
              targetId: orphan.id,
            });
          }
          return issues;
        }
        break;
      case "no-cycles":
        valid = !hasCycles(nodesArr, connsArr);
        break;
      case "connected-graph":
        valid = isConnected(nodesArr, connsArr);
        break;
      case "custom":
        if (rule.validate) {
          valid = rule.validate(nodesArr, connsArr);
        }
        break;
    }

    if (!valid) {
      issues.push({
        ruleId: rule.id,
        severity: rule.severity ?? "error",
        message: rule.message ?? `Graph failed rule "${rule.name}"`,
        target: "graph",
      });
    }
    return issues;
  }

  /** Run all validation rules and return results */
  const validationResult = computed<ValidationResult>(() => {
    if (!toValue(enabled)) {
      return {
        valid: true,
        issues: [],
        issuesByTarget: new Map(),
        errorCount: 0,
        warningCount: 0,
        infoCount: 0,
      };
    }

    const nodesArr = toValue(nodes);
    const connsArr = toValue(connections);
    const rulesArr = toValue(rules);

    const allIssues: ValidationIssue[] = [];

    for (const rule of rulesArr) {
      if (rule.enabled === false) continue;

      switch (rule.target) {
        case "node":
          allIssues.push(...executeNodeRule(rule as NodeValidationRule, nodesArr, connsArr));
          break;
        case "connection":
          allIssues.push(
            ...executeConnectionRule(rule as ConnectionValidationRule, nodesArr, connsArr),
          );
          break;
        case "graph":
          allIssues.push(...executeGraphRule(rule as GraphValidationRule, nodesArr, connsArr));
          break;
      }
    }

    // Group by target ID
    const issuesByTarget = new Map<string, ValidationIssue[]>();
    for (const issue of allIssues) {
      const key = issue.targetId ?? issue.target;
      const existing = issuesByTarget.get(key);
      if (existing) {
        existing.push(issue);
      } else {
        issuesByTarget.set(key, [issue]);
      }
    }

    return {
      valid: allIssues.filter((i) => i.severity === "error").length === 0,
      issues: allIssues,
      issuesByTarget,
      errorCount: allIssues.filter((i) => i.severity === "error").length,
      warningCount: allIssues.filter((i) => i.severity === "warning").length,
      infoCount: allIssues.filter((i) => i.severity === "info").length,
    };
  });

  /** Get validation issues for a specific node */
  function getNodeIssues(nodeId: string): ValidationIssue[] {
    return validationResult.value.issuesByTarget.get(nodeId) ?? [];
  }

  /** Get validation issues for a specific connection */
  function getConnectionIssues(connId: string): ValidationIssue[] {
    return validationResult.value.issuesByTarget.get(connId) ?? [];
  }

  /** Check if a specific node is valid */
  function isNodeValid(nodeId: string): boolean {
    const issues = getNodeIssues(nodeId);
    return !issues.some((i) => i.severity === "error");
  }

  /** Check if a specific connection is valid */
  function isConnectionValid(connId: string): boolean {
    const issues = getConnectionIssues(connId);
    return !issues.some((i) => i.severity === "error");
  }

  /** Get the highest severity issue for a node */
  function getNodeSeverity(nodeId: string): "error" | "warning" | "info" | null {
    const issues = getNodeIssues(nodeId);
    if (issues.some((i) => i.severity === "error")) return "error";
    if (issues.some((i) => i.severity === "warning")) return "warning";
    if (issues.some((i) => i.severity === "info")) return "info";
    return null;
  }

  /** Get the highest severity issue for a connection */
  function getConnectionSeverity(connId: string): "error" | "warning" | "info" | null {
    const issues = getConnectionIssues(connId);
    if (issues.some((i) => i.severity === "error")) return "error";
    if (issues.some((i) => i.severity === "warning")) return "warning";
    if (issues.some((i) => i.severity === "info")) return "info";
    return null;
  }

  return {
    /** Full validation result (computed) */
    validationResult,
    /** Get issues for a specific node */
    getNodeIssues,
    /** Get issues for a specific connection */
    getConnectionIssues,
    /** Check if a node is valid */
    isNodeValid,
    /** Check if a connection is valid */
    isConnectionValid,
    /** Get highest severity for a node */
    getNodeSeverity,
    /** Get highest severity for a connection */
    getConnectionSeverity,
    /** Create a default set of built-in rules */
    createDefaultRules,
  };
}

// ─── Module-level exports ──────────────────────────────────────────

/** Create a standard set of built-in validation rules */
export function createDefaultRules(): ValidationRule[] {
  return [
    {
      id: "node-required-label",
      name: "Required Label",
      target: "node",
      ruleType: "required-label",
      severity: "error",
      message: "Node must have a non-empty label",
    },
    {
      id: "node-valid-position",
      name: "Valid Position",
      target: "node",
      ruleType: "valid-position",
      severity: "error",
      message: "Node position is out of bounds",
    },
    {
      id: "connection-valid-endpoints",
      name: "Valid Endpoints",
      target: "connection",
      ruleType: "valid-endpoints",
      severity: "error",
      message: "Connection references non-existent node",
    },
    {
      id: "connection-no-self",
      name: "No Self-Connection",
      target: "connection",
      ruleType: "no-self-connection",
      severity: "error",
      message: "Connection cannot connect a node to itself",
    },
    {
      id: "connection-no-duplicate",
      name: "No Duplicate Connections",
      target: "connection",
      ruleType: "no-duplicate",
      severity: "warning",
      message: "Duplicate connection detected",
    },
    {
      id: "graph-no-orphan",
      name: "No Orphan Nodes",
      target: "graph",
      ruleType: "no-orphan-nodes",
      severity: "warning",
      message: "Some nodes have no connections",
    },
  ];
}
