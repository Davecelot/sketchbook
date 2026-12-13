# Decisions

The pinned default decisions a fresh project can inherit: init starts with an empty log, and installing a component copies in the decisions its contract cites (harness/lib/decisions.mts). Entries come from the source repo's spec/decisions/DECISIONS.md; rebuild with npm run build:docs. Accepted decisions are read-only; change one by adding a new entry that supersedes it.

## Index
- Inherited from Sketchbook: SB-0005, SB-0006, SB-0007, SB-0009, SB-0011, SB-0101, SB-0102, SB-0103, SB-0109, SB-0110, SB-0115, SB-0121, SB-0129, SB-0130, SB-0131, SB-0132, SB-0133, SB-0134, SB-0135, SB-0136, SB-0137, SB-0138, SB-0139, SB-0140, SB-0141, SB-0142, SB-0143, SB-0144, SB-0145, SB-0146, SB-0147, SB-0148, SB-0149, SB-0150, SB-0151, SB-0152, SB-0153, SB-0154, SB-0155, SB-0156, SB-0157, SB-0158, SB-0159, SB-0160, SB-0161, SB-0162, SB-0163, SB-0164, SB-0165, SB-0166, SB-0169

---

### SB-0169 · 2026-12-13 · Lifecycle acceptance is the Status and Approved-by fields
**Status:** proposed
**Context:** `sketchbook migrate lifecycle-decisions` wrote its lifecycle records with text that only fits a proposal ("this record proposes that status so a person can accept it", "(after a person accepts it)", "then set Status to accepted and add Approved-by"). All 38 migrated records (SB-0129, SB-0130, SB-0131, SB-0132, SB-0133, SB-0134, SB-0135, SB-0136, SB-0137, SB-0138, SB-0139, SB-0140, SB-0141, SB-0142, SB-0143, SB-0144, SB-0145, SB-0146, SB-0147, SB-0148, SB-0149, SB-0150, SB-0151, SB-0152, SB-0153, SB-0154, SB-0155, SB-0156, SB-0157, SB-0158, SB-0159, SB-0160, SB-0161, SB-0162, SB-0163, SB-0164, SB-0165, SB-0166) were then accepted, so their text contradicts their fields. Accepted records are read-only and are not edited.
**Decision:** A lifecycle record is accepted by its fields: `**Status:** accepted`, plus `**Approved-by:**` for beta and stable. The proposal wording inside SB-0129, SB-0130, SB-0131, SB-0132, SB-0133, SB-0134, SB-0135, SB-0136, SB-0137, SB-0138, SB-0139, SB-0140, SB-0141, SB-0142, SB-0143, SB-0144, SB-0145, SB-0146, SB-0147, SB-0148, SB-0149, SB-0150, SB-0151, SB-0152, SB-0153, SB-0154, SB-0155, SB-0156, SB-0157, SB-0158, SB-0159, SB-0160, SB-0161, SB-0162, SB-0163, SB-0164, SB-0165, SB-0166 is template text superseded by this record and carries no meaning for their status. The migration template now uses state-neutral wording that stays true after acceptance.
**Why:** R1 and X1 already read the fields, not the prose; recording that keeps the 38 records valid without rewriting accepted history.
**Watch out:** Any other template that writes a decision must word its text so it stays true once a person changes the Status.

### SB-0166 · 2026-12-10 · Migrate Command: a lifecycle decision for stable
**Status:** accepted
**Component:** Command
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:4ee6e9442b89d13d7424b422f6124aa1470aa96a367157c57c462a36948ed044
**Context:** Command is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Command stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0165 · 2026-12-10 · Migrate Dialog: a lifecycle decision for stable
**Status:** accepted
**Component:** Dialog
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:e076fdbcea544f36e8371dc4e52738713fdcd411939490db2f9e05d19691b9d2
**Context:** Dialog is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Dialog stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0164 · 2026-12-10 · Migrate Sidebar: a lifecycle decision for stable
**Status:** accepted
**Component:** Sidebar
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:41b8447c7a7b7fc42e48d9befd6e2764d5533166d77b015cd098a6b2a6e5a0a2
**Context:** Sidebar is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Sidebar stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0163 · 2026-12-10 · Migrate Typography: a lifecycle decision for stable
**Status:** accepted
**Component:** Typography
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:be62a3241ea19338bad3770346cbcf1dba9bc12bb77eacd38639378a08b8ecf8
**Context:** Typography is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Typography stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0162 · 2026-12-10 · Migrate Toggle Group: a lifecycle decision for stable
**Status:** accepted
**Component:** Toggle Group
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:4a7605b8df2e0609dfaf7f80b3e75e7f179727ab1c483ab1482dbeee2841faae
**Context:** Toggle Group is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Toggle Group stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0161 · 2026-12-10 · Migrate Toggle: a lifecycle decision for stable
**Status:** accepted
**Component:** Toggle
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:eed03d32ff01343e49bf33bdec1701d500eeb1ac6b9fd6b194bad67b36830a22
**Context:** Toggle is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Toggle stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0160 · 2026-12-10 · Migrate Textarea: a lifecycle decision for stable
**Status:** accepted
**Component:** Textarea
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:dc9c94d319ff56192c4393bbb003d3d4e5bb7da8dc6e54bc36c93cfca9160b63
**Context:** Textarea is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Textarea stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0159 · 2026-12-10 · Migrate Tabs: a lifecycle decision for stable
**Status:** accepted
**Component:** Tabs
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:e9702e3512a40930d1e4bb76bf98cd894223d842b1de92469dae734450df4b25
**Context:** Tabs is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Tabs stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0158 · 2026-12-10 · Migrate Table: a lifecycle decision for stable
**Status:** accepted
**Component:** Table
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:9db1160620ab49698a47abbb570d72baa037d3e291af3ef8b452a2b9a627e846
**Context:** Table is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Table stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0157 · 2026-12-10 · Migrate Switch: a lifecycle decision for stable
**Status:** accepted
**Component:** Switch
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:20493d1cc0737c331342b51d34513a264d006132fd9f9325a226ebcd98a56c6d
**Context:** Switch is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Switch stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0156 · 2026-12-10 · Migrate Spinner: a lifecycle decision for stable
**Status:** accepted
**Component:** Spinner
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:10b7c9f1256145df030d8797930508328ad47d6bbf5dca51a8a1a82a15b14141
**Context:** Spinner is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Spinner stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0155 · 2026-12-10 · Migrate Slider: a lifecycle decision for stable
**Status:** accepted
**Component:** Slider
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:15fb2d8d8dcaaefd214c20996c2341232140b3a5d2b4c74e36ae22d995da14c0
**Context:** Slider is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Slider stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0154 · 2026-12-10 · Migrate Skeleton: a lifecycle decision for stable
**Status:** accepted
**Component:** Skeleton
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:7b7fa2a3ad31957c508df40a50a6c558ff36da68dd4a4116a5af91928dc7fb19
**Context:** Skeleton is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Skeleton stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0153 · 2026-12-10 · Migrate Separator: a lifecycle decision for stable
**Status:** accepted
**Component:** Separator
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:0f6c993c3e3e5dfa2dd2b7420495779ab393d614709aa66acac0f55b8bc331b8
**Context:** Separator is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Separator stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0152 · 2026-12-10 · Migrate Scroll Area: a lifecycle decision for stable
**Status:** accepted
**Component:** Scroll Area
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:03f98f5114fbf001bc3916de8b6ec2ba58024dedf53c0ff4deb32da8d2bd5ed6
**Context:** Scroll Area is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Scroll Area stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0151 · 2026-12-10 · Migrate Radio Group: a lifecycle decision for stable
**Status:** accepted
**Component:** Radio Group
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:9d3df519a40a310522fb42dc368d3b90eda7030be2a6b438020aa2c7060965e2
**Context:** Radio Group is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Radio Group stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0150 · 2026-12-10 · Migrate Progress: a lifecycle decision for stable
**Status:** accepted
**Component:** Progress
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:406a25f25cccf43c3b55d6e34c4c93ff0296ebf8e2680776291b944b6b3112f1
**Context:** Progress is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Progress stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0149 · 2026-12-10 · Migrate Pagination: a lifecycle decision for stable
**Status:** accepted
**Component:** Pagination
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:373e4f49a47f6418b0d2ca537016559f116c98640b81a0390571c251140ab2dc
**Context:** Pagination is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Pagination stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0148 · 2026-12-10 · Migrate Native Select: a lifecycle decision for stable
**Status:** accepted
**Component:** Native Select
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:70048360968a293caf87d2916594f3b3640ecf351ef3ad91975557655fac194d
**Context:** Native Select is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Native Select stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0147 · 2026-12-10 · Migrate Label: a lifecycle decision for stable
**Status:** accepted
**Component:** Label
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:e15335369a105dc02fe00d4bc8880c417704ee76c744d3400a62d17226835cbb
**Context:** Label is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Label stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0146 · 2026-12-10 · Migrate Kbd: a lifecycle decision for stable
**Status:** accepted
**Component:** Kbd
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:5a32210ee901af58681704d2d6f8602ac160d18a49cfeefb9ed8c3c7dd6cfa4a
**Context:** Kbd is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Kbd stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0145 · 2026-12-10 · Migrate Item: a lifecycle decision for stable
**Status:** accepted
**Component:** Item
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:8814e83ec14136d9700b610040882b330a826046123a6abea11de67682c9d06a
**Context:** Item is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Item stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0144 · 2026-12-10 · Migrate Input Group: a lifecycle decision for stable
**Status:** accepted
**Component:** Input Group
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:e350ef6e6145b443a8848e95bb54f3a038ccde3a03cd24e380652194fa8e1af6
**Context:** Input Group is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Input Group stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0143 · 2026-12-10 · Migrate Input: a lifecycle decision for stable
**Status:** accepted
**Component:** Input
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:52918af23abeb901348fc4cfab542028b25351b8b4e5e660335278333641306a
**Context:** Input is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Input stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0142 · 2026-12-10 · Migrate Field: a lifecycle decision for stable
**Status:** accepted
**Component:** Field
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:156962dc3829eea125cc6bdff357086192911a367c061b461bd052fa6c558091
**Context:** Field is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Field stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0141 · 2026-12-10 · Migrate Empty: a lifecycle decision for stable
**Status:** accepted
**Component:** Empty
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:0bb0e71d1b77f6cfcff70299dba2dd1d4f8747666a83b1a5ebd69c9e15f3ff45
**Context:** Empty is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Empty stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0140 · 2026-12-10 · Migrate Direction: a lifecycle decision for stable
**Status:** accepted
**Component:** Direction
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:04cbd5966b1a7d2eb2bfef6908a5994a1416e9153d817e9506ef483e1059d871
**Context:** Direction is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Direction stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0139 · 2026-12-10 · Migrate Collapsible: a lifecycle decision for stable
**Status:** accepted
**Component:** Collapsible
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:17bf8d2cbf9419c76f414c477d0fab990af653f6425dd773826caa644b8e28bc
**Context:** Collapsible is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Collapsible stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0138 · 2026-12-10 · Migrate Checkbox: a lifecycle decision for stable
**Status:** accepted
**Component:** Checkbox
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:8c2421ddf56c2c282ad868082d78adf9de976a950baab2b02567eb5c307aef83
**Context:** Checkbox is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Checkbox stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0137 · 2026-12-10 · Migrate Card: a lifecycle decision for stable
**Status:** accepted
**Component:** Card
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:16d85c365a2e3b6ab8f678d7dc0eeacec0ddbb9fe662802a92472c557a501e9d
**Context:** Card is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Card stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0136 · 2026-12-10 · Migrate Button Group: a lifecycle decision for stable
**Status:** accepted
**Component:** Button Group
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:33ff2360b4009517632155f4ec405c6fd99699e0fb567b147e6dfb29085da3dd
**Context:** Button Group is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Button Group stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0135 · 2026-12-10 · Migrate Button: a lifecycle decision for stable
**Status:** accepted
**Component:** Button
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:f6f4a75c8c6e8f1be63d0b0044770150445d68ad92cf809df1a7b9de540d3b15
**Context:** Button is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Button stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0134 · 2026-12-10 · Migrate Breadcrumb: a lifecycle decision for stable
**Status:** accepted
**Component:** Breadcrumb
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:e69ec77824a72df5f16ee8fed2670b321f8d8e37d80e81e9c00dcfe197acc1a2
**Context:** Breadcrumb is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Breadcrumb stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0133 · 2026-12-10 · Migrate Badge: a lifecycle decision for stable
**Status:** accepted
**Component:** Badge
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:d768ef75fb28322951733ca6869894e0cbbf6b5df02f313d89b1dd2e7fd8c634
**Context:** Badge is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Badge stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0132 · 2026-12-10 · Migrate Avatar: a lifecycle decision for stable
**Status:** accepted
**Component:** Avatar
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:00ec4a71ed172df328d0b4a791b568e22247d3045968a31487267263c1dc1477
**Context:** Avatar is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Avatar stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0131 · 2026-12-10 · Migrate Aspect Ratio: a lifecycle decision for stable
**Status:** accepted
**Component:** Aspect Ratio
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:3ff6974e249b49ccc9171e40220c37b2ed906a72fa718c25ae90a504482afc8e
**Context:** Aspect Ratio is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Aspect Ratio stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0130 · 2026-12-10 · Migrate Alert: a lifecycle decision for stable
**Status:** accepted
**Component:** Alert
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:39547c7212d368eca849cd885c6775374a65b2eff3bc10b5ea3f2b71c0ea477b
**Context:** Alert is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Alert stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0129 · 2026-12-10 · Migrate Accordion: a lifecycle decision for stable
**Status:** accepted
**Component:** Accordion
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:cee9a74d4661008ef492fca8d1b2c2bd864505f955f3539a39896759d979eb9e
**Context:** Accordion is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Accordion stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0121 · 2026-11-17 · The design file may bind a spacing-scale step where the styles multiply the unit
**Status:** accepted
**Context:** ToggleGroup's gap is `calc(var(--sb-toggle-group-spacing-unit) * spacing)`; Onboarding uses `spacing="2"` (separate items) since the Nov 15 reflow fix. A design-file gap binds one variable and variables cannot multiply, so the set could only draw the joined bar, and check T4 refuses a contract token the styles do not use. Every spacing preset (`harness/standards/spacing.json`) is linear: step N is N x base and `space.unit` is step 1.
**Decision:** A library recipe may bind a step of the spacing scale (`space.N`) where the component's styles compute `space.unit x N`, and only for the pairs listed in `SCALE_BINDINGS` (`harness/lib/design/recipes.mts`, today `toggle-group: space.2`). ToggleGroup gets a design option `Spacing` (`0 | 2`, contract `$extensions["design.figma"]`): `0` is the joined bar, `2` draws separate items with every corner and border and the gap bound to `space.2`. FG9 (bindings are contract tokens) and FG12 / `parityOf` (bound tokens are styled) accept exactly those pairs; FG16 proves both looks.
**Why:** The value is exact in every brand (the scale is unit x N by construction), and nothing else in the drawn library leaves the component's own tokens.
**Watch out:** A custom spacing scale that is not linear breaks the equality; a new spacing value drawn in the file needs its step added to `SCALE_BINDINGS` and to the option's values.

### SB-0115 · 2026-11-14 · Link components drop script URLs from href
**Status:** accepted
**Context:** The project scan found eight elements that render a native `<a>` from an `href` prop (button, badge, item, breadcrumb link, pagination link, previous and next, sidebar menu button), bound straight into the template. Lit does not sanitize URLs, so an app that passes a user-supplied link renders `javascript:` as a script sink.
**Decision:** Every `href` goes through `safeHref()` (`src/utils/safe-href.ts`). It drops `javascript:`, `vbscript:` and `data:` URLs after removing the tab, newline and control characters browsers ignore inside a scheme, renders the `<a>` without `href`, and logs a console warning naming the URL. Every other value passes unchanged. A behavior spec per element proves a script URL is not rendered.
**Why:** A blocklist of the script-capable schemes closes the XSS sink without breaking legitimate links (`sms:`, `ftp:`, app schemes such as `slack:`) that an allowlist would refuse. This matches how React 19 and Angular treat `javascript:` URLs.
**Watch out:** A blocked link stops being a link: it leaves the tab order, which is visible in development through the warning. This is defense in depth, not a substitute for the app validating the URLs it stores. A new element that renders `href` must use `safeHref()` too.

### SB-0110 · 2026-11-13 · New semantic token size.breakpoint.narrow
**Status:** accepted
**Context:** Sidebar switches to a drawer below a narrow viewport (sidebar contract Q4); the owner chose a token over a literal.
**Decision:** Add size.breakpoint.narrow (dimension) with base "{breakpoint.md}" (sketchbook tokens add).
**Why:** A role name ("narrow") lets components agree on one switch point while the foundation step stays replaceable through the breakpoints preset (SB-0109).
**Watch out:** CSS: light 0 changed, 1 added, 0 removed. Components using changed semantic tokens: none yet (Sidebar through sidebar.breakpoint).

### SB-0109 · 2026-11-13 · breakpoints uses the tailwind preset
**Status:** accepted
**Context:** Sidebar needs a viewport breakpoint, and media queries cannot read custom properties. The owner chose a breakpoint token with a build step over a documented literal (sidebar contract Q4).
**Decision:** brand.config.json breakpoints = { "preset": "tailwind" } (Five breakpoints) via sketchbook tokens preset breakpoints tailwind. Source: https://tailwindcss.com/docs/responsive-design. The style build (scripts/build-styles.mjs, also used by check G1 and sketchbook prefix) inlines a component length token written as `var(--sb-…)` inside an `@media` query with its resolved value; anything else in a media query fails the build. Scripts read the same token at runtime with getComputedStyle, so there is no second constant.
**Why:** The breakpoint follows the brand like every other foundation, stays checked by T4 (the component token is used) and needs no literal; inlining only media preludes keeps every other variable live.
**Watch out:** CSS: light 0 changed, 5 added, 0 removed. A changed breakpoint reaches components only after a rebuild (sketchbook generate or propagate), unlike other tokens that update live.

### SB-0103 · 2026-11-12 · Add Command
**Status:** accepted
**Context:** The docs site needs a search palette: a field that filters grouped pages, arrows to move, Enter to go, an empty state, shown inside a dialog. The visual reference's Command covers it.
**Decision:** Add Command (spec/components/command/) as eight elements sharing state through context (the dialog version is the composition sb-dialog > sb-command, not a part). DOM focus stays in the search field (role combobox); the active item is exposed with aria-activedescendant set as an element reference (ariaActiveDescendantElement) from the field to the sb-command-item host, plus ariaControlsElements to the listbox. Filtering is built in (every term must appear in value or keywords, case and accent insensitive, document order kept) and can be turned off with filter=manual. Choosing fires sb-select with { value }. A polite status announces the result count. Not form-associated: the search text is never submitted.
**Why:** SB-0009 rules out ID references across shadow roots, and moving DOM focus to the items breaks typing; element references from a shadow root outward resolve, as Tabs already relies on. A built-in substring rule meets the docs need with no consumer code; manual leaves room for remote search without an API change.
**Watch out:** Screen-reader output for element-reference aria-activedescendant needs a manual pass (VoiceOver, NVDA). Deviations from the reference: Home/End move the caret (APG), matches are not ranked, the active item adds an inset ring (accent fill alone is about 1.1:1), the shortcut on the active item uses accent-foreground. Two semantic tokens are missing (list maximum height, shortcut letter spacing).

### SB-0102 · 2026-11-12 · Add Dialog
**Status:** accepted
**Context:** The docs site needs a modal search palette (a Command inside a Dialog), and edit and confirm dialogs come next. The library has no overlay yet.
**Decision:** Add Dialog (spec/components/dialog/) as eight elements: `sb-dialog` (owns `open`, fires `sb-toggle` and a cancelable `sb-cancel` before Escape or a backdrop click closes), `sb-dialog-trigger` and `sb-dialog-close` (role-less wrappers around a slotted control), `sb-dialog-content` (the surface, built-in close Button with `hideCloseButton` and a translatable `closeLabel`), `sb-dialog-header`, `sb-dialog-footer`, `sb-dialog-title`, `sb-dialog-description`. The surface is the platform's modal dialog (`<dialog>` with `showModal()` in the content's shadow root, slotted content). The title names it and the description describes it through element references (`ariaLabelledByElements` / `ariaDescribedByElements`), with an `aria-label` copy of the title where unsupported; host `aria-label` on the content names a dialog with no title. The title host is a level 2 heading through ElementInternals.
**Why:** The native modal dialog gives the top layer, an inert page, Escape and focus restore with no focus-trap script (SB-0007, native first). SB-0009 rules out ID references across shadow roots; element references from a shadow root out to the light DOM resolve, as Accordion's region already relies on. Alternatives: a script focus trap with a portal (re-implements the platform), compose-only close (no visible close by default, against the APG).
**Watch out:** Native Tab from the last control may pass through the browser's own controls before wrapping (the APG and the reference wrap inside the page). A native modal does not lock page scroll, so the component locks the document element while open. `<form method="dialog">` does not close it. The backdrop and max-width tokens exist (color.overlay, size.dialog.max-width). On narrow screens the footer stacks in DOM order (the visual reference reverses it). Deferred: non-modal, alert dialog, sheet, animation, sticky header and footer. Screen-reader output for the element-reference name needs a manual pass (VoiceOver, NVDA).

### SB-0101 · 2026-11-12 · Add Sidebar
**Status:** accepted
**Context:** The docs-site shell needs a navigation sidebar: a named landmark with a header, labelled groups of links, the current page marked, optional collapse, and an off-canvas drawer on narrow viewports. SB-0030 kept sidebar layouts out of the kits until the component exists.
**Decision:** PROPOSAL: add Sidebar (spec/components/sidebar/) as eleven custom elements with the reference's names: provider, sidebar, header, content, footer, group, group label, menu, menu item, menu button, trigger. The provider owns the wide-viewport `open` state (alias of `expanded`, as Collapsible) and shares it through context (SB-0007); `collapsible` is `offcanvas` | `none` (extension). The panel is one native nav landmark named by `label`; menus are lists of links with `aria-current="page"` on the active one; groups are named by their label through element references; the trigger is a disclosure button that references the panel through `ariaControlsElements`, never an ID (SB-0009). Below the breakpoint the panel becomes a native modal dialog drawer (inert page, Escape, focus back to the trigger).
**Why:** It is the smallest set the docs shell needs plus what is cheap and coherent; a provider keeps the trigger outside the panel without ID wiring; native nav, links and dialog give the semantics without scripts. Deferred: end side, floating and inset looks, icon collapse, rail, actions, badges, skeleton, sub-menus, cookie persistence, keyboard shortcut.
**Watch out:** The surface, panel widths and backdrop use their own tokens (color.sidebar, color.sidebar-foreground, color.sidebar-border, size.sidebar.width, size.sidebar.drawer-width, the color.overlay shared with Dialog). The breakpoint is a token, not a literal: sidebar.breakpoint (size.breakpoint.narrow, SB-0110) is inlined into the media query at build time and read at runtime by the provider (SB-0109), so a changed breakpoint needs a rebuild. `collapsible=none` still gives a drawer on narrow viewports (the reference turns it off).

### SB-0011 · 2026-11-08 · Owner pre-approves all remaining waves
**Context:** The owner asked to complete every phase without being asked (2026-11-08).
**Decision:** The planning gate still runs (contract, check, plan.md for every component), but each plan is recorded as approved by this decision instead of a per-wave approval. Test-first, checks, parity audit and review before beta are unchanged.
**Why:** Keep the gate's artifacts and quality bar while removing the wait.
**Watch out:** Decisions a plan would normally ask about are taken with the recommendation and listed in that plan's open questions as answered, so the owner can revisit them.

### SB-0009 · 2026-11-08 · Shadow-DOM controls: what crosses the boundary and what doesn't
**Context:** The review-rangers review and the parity audit of Spinner, Button and Input (reports in docs/parity-audits/) found three shadow-DOM gaps, each reproduced in Chromium.
**Decision:** (1) Form controls handle Enter themselves and call `form.requestSubmit()`, because an input inside a shadow root has no form owner and implicit submission never fires. (2) A prop that shows an error also sets a `customError` validity, so the form blocks submission. (3) Only `aria-label` is forwarded from the host; `aria-labelledby` and `aria-describedby` are not, because ID references don't resolve across shadow roots.
**Why:** Each gap broke a promise in the contract while every test passed; the tests now cover all three.
**Watch out:** Enter submits without a submitter, so a ds-button submit's name/value is not sent on Enter (logged as Input drift).

### SB-0007 · 2026-11-08 · Component architecture for the 35 Tier 1 components
**Context:** shadcn/ui is the UI reference; implementation is Lit Web Components built the the reference implementation way.
**Decision:** Parts are separate custom elements named like shadcn's (`ds-card`, `ds-card-header`); compound state uses `@lit/context`; roving focus is one reactive controller generalized from a name-based radio-group mixin; native elements first (checkbox, switch, radio, select, range, ARIA table roles on custom elements); `ds-direction` sets `dir` and components read `:dir(rtl)`. Shared mixins and controllers are added in the wave that first needs them (hammock YAGNI).
**Why:** Native semantics and proven patterns give accessibility for free; shadcn names keep the API familiar.
**Watch out:** Native Select must mirror light-DOM options into its shadow `<select>`; Slider needs one range input per thumb.

### SB-0006 · 2026-11-08 · Button: href, xs sizes, and Spinner in the slice
**Context:** Open question Q4 and current shadcn Button sizes.
**Decision:** `href` renders a native `<a part="button">` with button styling (shadcn's asChild link pattern). Sizes add `xs` (24px) and `icon-xs`. Spinner is built in the slice and Button uses it.
**Why:** Links keep link semantics; sizes match the reference; no throwaway inline spinner.
**Watch out:** With `href`, `type`, `name` and `value` are ignored and `disabled` removes the href (links can't be disabled natively).

### SB-0005 · 2026-11-08 · Button and Input follow shadcn/ui, with three accessibility deviations
**Context:** UI follows shadcn/ui; process follows the contract-first standard; D-001 makes accessibility a requirement.
**Decision:** Button gets shadcn variants and sizes (icon-only via `size="icon"`), plus a `loading` prop. Input gets shadcn's look with label, description and error built in. Deviations: solid 3px focus ring; loading keeps focus; the Input error is announced when it appears.
**Why:** shadcn's ring/50 is below 3:1; the reference implementation's loading drops focus mid-action; an unannounced error is missed by screen-reader users.
**Watch out:** Every deviation is listed in the contract's `realizations.*.drift` so it can be revisited.
