"use strict";
// The one response shape every Cinemax API endpoint uses.
function ok(res, data, code = 200) {
  return res.status(code).json({
    developer: "BERA TECH",
    owner: "BRUCE BERA",
    success: true,
    code,
    data,
  });
}
function fail(res, code, message) {
  return res.status(code).json({
    developer: "BERA TECH",
    owner: "BRUCE BERA",
    success: false,
    code,
    message,
  });
}
module.exports = { ok, fail };
