function authCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.AUTH_COOKIE_SECURE === "true",
    sameSite: "lax",
    path: "/"
  };
}

function setAuthCookie(res, token) {
  res.cookie("authToken", token, {
    ...authCookieOptions(),
    maxAge: 24 * 60 * 60 * 1000
  });
}

function clearAuthCookie(res) {
  res.clearCookie("authToken", authCookieOptions());
}

module.exports = { clearAuthCookie, setAuthCookie };
