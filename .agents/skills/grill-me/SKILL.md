---
name: grill-me
description: Interview the user to stress-test a plan or design before building. Use when the user says "grill me".
disable-model-invocation: true
---

# Grill me

Interview the user until you both understand the plan the same way.

Treat it as a tree of decisions. The frontier is every decision whose prerequisites are settled. Each round, ask the whole frontier, numbered, each with your recommended answer, worded so that "yes" accepts it. Wait for answers, then recompute the frontier.

Look up facts in the repo yourself. Put decisions to the user.

Stop when the frontier is empty. Do not build until the user confirms the shared understanding.
