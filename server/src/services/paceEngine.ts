export interface StudyNode {
  id: string;
  orderIndex: number;
  title: string;
  estimatedMinutes: number;
  priorityWeight: number;
  completed: boolean;
}

export interface DailyPlanResult {
  mode: 'ON_TRACK' | 'REBALANCED' | 'TRIAGE_OUT_OF_TIME';
  daysRemaining: number;
  requiredDailyMinutes: number;
  dueReviewMinutes: number;
  todaysNodes: StudyNode[];
  deferredLowYieldNodes: StudyNode[];
  message: string;
}

export function buildDailyPlan(params: {
  nodes: StudyNode[];
  dueReviewCount: number;
  targetDeadline: Date;
  dailyBudgetMinutes: number;
  maxCapacityMinutes: number;
  now?: Date;
}): DailyPlanResult {
  const now = params.now ?? new Date();
  const msPerDay = 24 * 60 * 60 * 1000;
  const daysRemaining = Math.max(1, Math.ceil((params.targetDeadline.getTime() - now.getTime()) / msPerDay));
  const uncompleted = params.nodes
    .filter((node) => !node.completed)
    .sort((a, b) => a.orderIndex - b.orderIndex);
  const dueReviewMinutes = Math.ceil(params.dueReviewCount * 0.75);
  const remainingNewMinutes = uncompleted.reduce((sum, node) => sum + node.estimatedMinutes, 0);
  const requiredDailyMinutes = Math.ceil((remainingNewMinutes + dueReviewMinutes) / daysRemaining);

  if (requiredDailyMinutes > params.maxCapacityMinutes) {
    const availableNewMinutes = Math.max(10, params.maxCapacityMinutes - dueReviewMinutes);
    const sorted = [...uncompleted].sort(
      (a, b) => b.priorityWeight - a.priorityWeight || a.orderIndex - b.orderIndex,
    );
    const todaysNodes: StudyNode[] = [];
    const deferredLowYieldNodes: StudyNode[] = [];
    let used = 0;
    for (const node of sorted) {
      if (node.priorityWeight === 1 || used + node.estimatedMinutes > availableNewMinutes) {
        deferredLowYieldNodes.push(node);
      } else {
        todaysNodes.push(node);
        used += node.estimatedMinutes;
      }
    }
    todaysNodes.sort((a, b) => a.orderIndex - b.orderIndex);
    return {
      mode: 'TRIAGE_OUT_OF_TIME',
      daysRemaining,
      requiredDailyMinutes,
      dueReviewMinutes,
      todaysNodes,
      deferredLowYieldNodes,
      message: `Time is tight (${daysRemaining}d left). High-yield triage is active: focus on ${todaysNodes.length} core sections and defer ${deferredLowYieldNodes.length} lower-priority sections.`,
    };
  }

  const isRebalanced = requiredDailyMinutes > params.dailyBudgetMinutes;
  const targetMinutesToday = Math.max(params.dailyBudgetMinutes, requiredDailyMinutes);
  const availableNewMinutes = Math.max(10, targetMinutesToday - dueReviewMinutes);
  const todaysNodes: StudyNode[] = [];
  let used = 0;
  for (const node of uncompleted) {
    if (todaysNodes.length > 0 && used + node.estimatedMinutes > availableNewMinutes) break;
    todaysNodes.push(node);
    used += node.estimatedMinutes;
  }
  return {
    mode: isRebalanced ? 'REBALANCED' : 'ON_TRACK',
    daysRemaining,
    requiredDailyMinutes,
    dueReviewMinutes,
    todaysNodes,
    deferredLowYieldNodes: [],
    message: isRebalanced
      ? `Adjusted pace to ${requiredDailyMinutes} min/day so you can finish on time without cramming.`
      : `On track! Complete ${todaysNodes.length} section(s) and ${params.dueReviewCount} quick review(s) today.`,
  };
}
