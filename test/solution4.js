/* 테스트 전용 정답 (학생 화면에는 포함되지 않음) */
module.exports = {
  1: 'score += metric(schedule, item["metric"]) * item["importance"] / total',
  2: "if scores[order[j]] < scores[order[min_idx]]:\n    min_idx = j",
  3: "order[i], order[min_idx] = order[min_idx], order[i]",
  4: "if is_hard(current[target][a]):\n    queue.append((a, b))",
  5: "a, b = queue.popleft()",
  6: "history.append(list(current[target]))",
  7: "current[target] = history.pop()",
};
