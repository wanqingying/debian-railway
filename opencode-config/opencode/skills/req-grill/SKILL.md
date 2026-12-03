---
name: req-grill
description: 需求讨论与澄清。把模糊需求按决策树逐轮问清楚（frontier、每题附推荐答案），同步治理术语与决策（GLOSSARY/ADR）。当用户说"讨论下这个需求""需求还没想清楚""先别动手帮我问清楚""这个功能到底要做什么"，或需求存在多处歧义、多方参与、需要先定边界与验收标准时使用。Grill the user about a requirement, plan or decision until there is shared understanding.
---

# Requirement grilling

One entry point for requirement discussion: the interview itself, plus the domain language it sharpens.
Merged from upstream `grilling` + `grill-me` + `grill-with-docs` + `domain-modeling`; those four are no
longer installed under their own names.

## Two modes

| Mode | When | What it leaves behind |
| --- | --- | --- |
| **In a repo** (default) | there is a working directory | `GLOSSARY.md` and ADRs, written as terms and decisions crystallise |
| **No repo** | a plan, a design, a message, anything with no repo under it | nothing on disk; the alignment lives in the conversation |

Pick by the working directory. In a repo never run the stateless variant: writing it down is strictly
better. Formats: [GLOSSARY-FORMAT.md](GLOSSARY-FORMAT.md), [ADR-FORMAT.md](ADR-FORMAT.md).

## How a session runs

Interview the user relentlessly until you reach a shared understanding. Map this as a **design tree**: every decision branches into the decisions that hang off it.

Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled: the questions you can ask _now_ without guessing at answers you haven't heard yet. Ask the whole frontier in one round: number each question and give your recommended answer. Then wait for the user's answers before the next round.

Word each question so "yes" accepts your recommended answer, and render the round with the **`decide`** skill — see **Rendering a round** below. Never post a round as a markdown list.

Each round the user answers reshapes the tree: settled decisions push the frontier outward and unblock questions that depended on them. Recompute the frontier and ask the next round. A question whose answer depends on another question still open in this round belongs to a _later_ round, not this one.

Finding _facts_ is your job, never the user's. When a frontier question needs a fact from the environment (filesystem, tools, etc.), dispatch a sub-agent with a fresh context window to find it; don't ask the user for anything you could look up yourself. Don't block on it: a running exploration is an unsettled prerequisite, so only the questions downstream of it wait for the sub-agent to report; ask the rest of the frontier now. The _decisions_ are the user's: put each to them and wait.

**Resolve facts before you render, not while the page is open.** Every card's `背景信息` must rest on
checked facts — real paths, real interfaces, real tickets — not on guesses. If a card needs a fact you
have not confirmed, it is not ready: either go get it first, or drop the card from this round and carry it
as an internal to-check item. A round where the user has to correct your background has failed the
"facts are yours" rule. When a finding has to outlive the session (a supplier schema, a contract detail, a
清关 rule), write it down with its source rather than only quoting it inside the round.

The session is done when the frontier is empty: every branch of the design tree visited, nothing left silently assumed. Do not act on it until the user confirms you have reached a shared understanding.

## Rendering a round

This skill decides **what** to ask (the frontier); the **`decide`** skill decides **how** to ask — which
carrier, what goes in `背景信息`, and how an answer comes back. Load `decide` before rendering, put the whole
frontier into one round, and read answers by its contract rather than by a format of your own. Use its HTML
round for this: native cards have no note field and no background, so a condition like 「只在 assistant 建，
但路径我指定」 has nowhere to go but the chat.

- `explain` back → answer in the conversation in at most five lines (这是什么 / 分歧在哪 / 各选会怎样 /
  我建议哪个), then re-ask that card next round with the sharpening folded into its background.
- `custom` back → the note holds the user's own answer; read it and use it, never re-ask.
- A remark attached to a chosen option narrows that choice; apply it before moving on.
- Facts in every card were confirmed before the page went up (see above); a card you cannot fill with facts
  is not ready.

## Sharpen the domain model as you go

Actively build and sharpen the project's domain model as you design. This is the *active* discipline: challenging terms, inventing edge-case scenarios, and writing the glossary and decisions down the moment they crystallise. (Merely *reading* `GLOSSARY.md` for vocabulary is not this skill: that's a one-line habit any skill can do. This skill is for when you're changing the model, not just consuming it.)

### File structure

Most repos have a single context:

```
/
├── GLOSSARY.md
├── docs/
│   └── adr/
│       ├── 0001-event-sourced-orders.md
│       └── 0002-postgres-for-write-model.md
└── src/
```

If a `GLOSSARY-MAP.md` exists at the root, the repo has multiple contexts. The map points to where each one lives:

```
/
├── GLOSSARY-MAP.md
├── docs/
│   └── adr/                          ← system-wide decisions
├── src/
│   ├── ordering/
│   │   ├── GLOSSARY.md
│   │   └── docs/adr/                 ← context-specific decisions
│   └── billing/
│       ├── GLOSSARY.md
│       └── docs/adr/
```

Create files lazily: only when you have something to write. If no `GLOSSARY.md` exists, create one when the first term is resolved. If no `docs/adr/` exists, create it when the first ADR is needed.

### During the session

#### Challenge against the glossary

When the user uses a term that conflicts with the existing language in `GLOSSARY.md`, call it out immediately. "Your glossary defines 'cancellation' as X, but you seem to mean Y. Which is it?"

#### Sharpen fuzzy language

When the user uses vague or overloaded terms, propose a precise canonical term. "You're saying 'account': do you mean the Customer or the User? Those are different things."

#### Discuss concrete scenarios

When domain relationships are being discussed, stress-test them with specific scenarios. Invent scenarios that probe edge cases and force the user to be precise about the boundaries between concepts.

#### Cross-reference with code

When the user states how something works, check whether the code agrees. If you find a contradiction, surface it: "Your code cancels entire Orders, but you just said partial cancellation is possible. Which is right?"

#### Update GLOSSARY.md inline

When a term is resolved, update `GLOSSARY.md` right there. Don't batch these up: capture them as they happen. Use the format in [GLOSSARY-FORMAT.md](./GLOSSARY-FORMAT.md).

`GLOSSARY.md` should be totally devoid of implementation details. Do not treat `GLOSSARY.md` as a spec, a scratch pad, or a repository for implementation decisions. It is a glossary and nothing else.

#### Offer ADRs sparingly

Only offer to create an ADR when all three are true:

1. **Hard to reverse**: the cost of changing your mind later is meaningful
2. **Surprising without context**: a future reader will wonder "why did they do it this way?"
3. **The result of a real trade-off**: there were genuine alternatives and you picked one for specific reasons

If any of the three is missing, skip the ADR. Use the format in [ADR-FORMAT.md](./ADR-FORMAT.md).
