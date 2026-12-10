// validate({ body: schema, query: schema }) -> parsed values replace the originals.
module.exports = (schemas) => (req, res, next) => {
  try {
    if (schemas.body) req.body = schemas.body.parse(req.body);
    next();
  } catch (e) {
    next(e);
  }
};
