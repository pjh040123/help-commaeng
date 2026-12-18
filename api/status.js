const { status } = require("../lib/ai-core");

module.exports = (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json(status());
};
