const { handleAI } = require("../lib/ai-core");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST만 지원합니다." });
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body) return res.status(400).json({ error: "잘못된 요청입니다." });
  const r = await handleAI(body);
  res.status(r.status).json(r.json);
};
