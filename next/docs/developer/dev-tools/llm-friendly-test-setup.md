# LLM-friendly test setup

This guidance is now in the [Testing guide](https://luma.gl/next/docs/developer-guide/contributing.md#how-the-test-infrastructure-fits-together).

## Browser CI cadence and shard timing[​](#browser-ci-cadence-and-shard-timing "Direct link to Browser CI cadence and shard timing")

PRs run three general browser shards and two Graph compute shards. PRs that change physics inputs also run 60 physics tests with SwiftShader on Ubuntu. Master pushes run all regular physics tests on one Mac. Scheduled and manual physics runs share one Mac between the regular suite and endurance tests. The sequencer uses measured file durations. Refresh Linux and native physics weights separately with `scripts/ci/browser-timings.mjs`. Compare actual job durations after changing weights, not only predicted bucket totals.

**Render conformance** runs nightly, on manual dispatch, and on PRs changing the relevant tests, renderer dependencies, or scheduling. Its 52 cases include glTF unlit shading, tangent handedness, and shadow visibility. The workflow checks GPU availability and rejects skipped cases. Every PR still runs the material smoke test and the remaining general ray tracing regressions.

Run the extended matrix locally with:

```
LUMA_TEST_BROWSER_GROUP=render-conformance yarn test-headless --no-coverage
```

Unfiltered local `yarn test` and release shards still include the full material matrix. Only the `general` PR group excludes it; selecting conformance must not inherit that exclusion. Existing physics endurance scheduling remains separate. Avoid overlapping local suites: after normal commit hooks run the node tests, run the headless phase once rather than repeating the node phase in `yarn test`.
