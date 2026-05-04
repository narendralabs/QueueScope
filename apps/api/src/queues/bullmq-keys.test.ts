import assert from "node:assert/strict";
import { test } from "node:test";
import { bullmqIdKeyPattern, extractQueueNameFromIdKey } from "./bullmq-keys.js";

test("builds the BullMQ queue discovery pattern from a configurable prefix", () => {
  assert.equal(bullmqIdKeyPattern("bull"), "bull:*:id");
  assert.equal(bullmqIdKeyPattern("tenant:jobs"), "tenant:jobs:*:id");
});

test("extracts queue names from default BullMQ id keys", () => {
  assert.equal(extractQueueNameFromIdKey("bull:email:id", "bull"), "email");
  assert.equal(extractQueueNameFromIdKey("bull:billing-events:id", "bull"), "billing-events");
});

test("extracts queue names when the prefix contains regexp characters", () => {
  assert.equal(extractQueueNameFromIdKey("team.jobs:email:id", "team.jobs"), "email");
  assert.equal(extractQueueNameFromIdKey("team.jobs:email:id", "teamXjobs"), undefined);
});
