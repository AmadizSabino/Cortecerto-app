# Architecture and policy

This folder records how this product fits the ASC Lda architecture and development policy, and the
decisions taken about it. It is documentation only: nothing here is code, configuration or an
implementation approval.

| File | What it holds |
|---|---|
| [baseline.md](baseline.md) | The verified product baseline and the outcome of the read-only assessment (Z-0) |
| [decisions.md](decisions.md) | Decision log: existing accepted decisions and Product Owner decisions since policy adoption |
| [pif-boundary.md](pif-boundary.md) | The proposed product-side boundary for the ASC AI Product Integration Framework (design only) |
| [gap-register.md](gap-register.md) | Requirement and decision gap register, with status and the increment that addresses each gap |
| [policy-v1.0/](policy-v1.0/) | Unmodified copy of the ASC AI Architecture and Policy Pack v1.0, with its SHA-256 checksums |

## How to use it

- The policy in `policy-v1.0/` applies to every ASC-owned product (this one, Zelovia and future
  products). Each product keeps its own copy, its own baseline and its own decision log.
- Work follows bounded increments: inspect, propose, Product Owner approval, implement, test, hand
  over (policy §10). An approval covers only the increment it names.
- A strategic or architecture approval (D-ALT-01–09, D-PIF-01) is not permission to implement those
  capabilities here.
- When the policy changes, add a new `policy-vX.Y/` folder next to this one; do not edit the copy.
- Check the copy is intact: `cd docs/architecture/policy-v1.0 && sha256sum -c SHA256SUMS.txt`.
