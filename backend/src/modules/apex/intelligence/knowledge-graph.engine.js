function getPrerequisiteClosure(seedTopicIds, edges) {
  const visibleTopicIds = new Set(seedTopicIds);
  let expanded = true;

  while (expanded) {
    expanded = false;
    for (const { topicId, prerequisiteTopicId } of edges) {
      if (visibleTopicIds.has(topicId) && !visibleTopicIds.has(prerequisiteTopicId)) {
        visibleTopicIds.add(prerequisiteTopicId);
        expanded = true;
      }
    }
  }

  return visibleTopicIds;
}

function wouldCreatePrerequisiteCycle(topicId, prerequisiteTopicId, edges) {
  if (topicId === prerequisiteTopicId) return true;

  const prerequisitesByTopic = new Map();
  for (const edge of edges) {
    const prerequisites = prerequisitesByTopic.get(edge.topicId) || [];
    prerequisites.push(edge.prerequisiteTopicId);
    prerequisitesByTopic.set(edge.topicId, prerequisites);
  }

  const visited = new Set();
  const pending = [prerequisiteTopicId];
  while (pending.length) {
    const currentTopicId = pending.pop();
    if (currentTopicId === topicId) return true;
    if (visited.has(currentTopicId)) continue;
    visited.add(currentTopicId);
    pending.push(...(prerequisitesByTopic.get(currentTopicId) || []));
  }

  return false;
}

module.exports = { getPrerequisiteClosure, wouldCreatePrerequisiteCycle };
