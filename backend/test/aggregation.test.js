const assert = require("node:assert/strict");
const test = require("node:test");
const User = require("../src/models/User");
const { groupUsersByInterest } = require("../src/controllers/adminController");
const { listPostsByUser } = require("../src/controllers/postController");

function responseRecorder() {
  return {
    statusCode: 200,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test("interest grouping uses one aggregate call with paginated results", async () => {
  const originalAggregate = User.aggregate;
  const response = responseRecorder();
  let callCount = 0;
  let pipeline;
  User.aggregate = (stages) => {
    callCount += 1;
    pipeline = stages;
    return Promise.resolve([{
      items: [{ interest: "chess", userCount: 1, users: [] }],
      metadata: [{ total: 1 }]
    }]);
  };

  try {
    await groupUsersByInterest({ query: { page: "2", limit: "5" } }, response, (error) => {
      throw error;
    });
  } finally {
    User.aggregate = originalAggregate;
  }

  assert.equal(callCount, 1);
  assert.equal(pipeline.some((stage) => "$unwind" in stage), true);
  assert.equal(pipeline.some((stage) => "$group" in stage), true);
  assert.equal(pipeline.at(-1).$facet.items[1].$skip, 5);
  assert.equal(response.body.pagination.total, 1);
});

test("user posts use one lookup aggregation with indexed pagination stages", async () => {
  const originalAggregate = User.aggregate;
  const response = responseRecorder();
  const userId = "507f1f77bcf86cd799439011";
  let callCount = 0;
  let pipeline;
  User.aggregate = (stages) => {
    callCount += 1;
    pipeline = stages;
    return Promise.resolve([{
      _id: userId,
      name: "Reader",
      items: [{ _id: "post-1" }],
      total: 7
    }]);
  };

  try {
    await listPostsByUser(
      { params: { userId }, query: { page: "2", limit: "5" } },
      response,
      (error) => {
        throw error;
      }
    );
  } finally {
    User.aggregate = originalAggregate;
  }

  assert.equal(callCount, 1);
  const lookup = pipeline.find((stage) => stage.$lookup)?.$lookup;
  assert.ok(lookup);
  assert.ok(lookup.pipeline.some((stage) => "$match" in stage));
  const facet = lookup.pipeline.find((stage) => "$facet" in stage).$facet;
  assert.equal(facet.items.find((stage) => "$skip" in stage).$skip, 5);
  assert.equal(facet.items.find((stage) => "$limit" in stage).$limit, 5);
  assert.deepEqual(response.body.pagination, { page: 2, limit: 5, total: 7, pages: 2 });
});
