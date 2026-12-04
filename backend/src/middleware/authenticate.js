const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function authenticate(req, res, next) {
  const authorization = req.get("authorization");
  const [scheme, token] = authorization ? authorization.split(" ") : [];
  const credential = scheme === "Bearer" && token ? token : req.cookies?.authToken;

  if (!credential) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const payload = jwt.verify(credential, process.env.JWT_SECRET);
    if (typeof payload !== "object" || typeof payload.sub !== "string") {
      return res.status(401).json({ message: "Invalid or expired token" });
    }
    const user = await User.findById(payload.sub).select("_id name email role interests");
    if (!user) {
      return res.status(401).json({ message: "Invalid or expired token" });
    }
    req.user = user;
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return res.status(401).json({ message: "Invalid or expired token" });
    }
    return next(error);
  }
}

module.exports = authenticate;
