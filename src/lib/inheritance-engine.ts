// محرك المواريث الشرعية — كسور دقيقة، بلا ذكاء اصطناعي. الترجيحات الفقهية الموضحة في ASSUMPTIONS قيد مراجعة المحامي.
export type F = [number, number];
const g = (a: number, b: number): number => (b ? g(b, a % b) : Math.abs(a));
const nf = (n: number, d: number): F => {
  const k = g(n, d) || 1;
  return [n / k, d / k];
};
const add = (a: F, b: F) => nf(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const sub = (a: F, b: F) => nf(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const mul = (a: F, b: F) => nf(a[0] * b[0], a[1] * b[1]);
const lcm = (a: number, b: number) => (a / g(a, b)) * b;
const Z: F = [0, 1];

export const HEIRS = [
  ["husband", "الزوج", 1],
  ["wives", "الزوجات", 4],
  ["sons", "الأبناء", 20],
  ["daughters", "البنات", 20],
  ["sonsSons", "أبناء الابن", 20],
  ["sonsDaughters", "بنات الابن", 20],
  ["father", "الأب", 1],
  ["mother", "الأم", 1],
  ["grandfather", "الجد لأب", 1],
  ["gmMother", "الجدة لأم", 1],
  ["gmFather", "الجدة لأب", 1],
  ["fullBrothers", "الإخوة الأشقاء", 20],
  ["fullSisters", "الأخوات الشقيقات", 20],
  ["patBrothers", "الإخوة لأب", 20],
  ["patSisters", "الأخوات لأب", 20],
  ["matSiblings", "الإخوة لأم (ذكورًا وإناثًا)", 20],
  ["fullNephews", "أبناء الأخ الشقيق", 20],
  ["patNephews", "أبناء الأخ لأب", 20],
  ["fullUncles", "الأعمام الأشقاء", 20],
  ["patUncles", "الأعمام لأب", 20],
  ["cousins", "أبناء العم الشقيق", 20],
] as const;
export type HeirKey = (typeof HEIRS)[number][0];
export type Heirs = Partial<Record<HeirKey, number>>;
export const LABEL = Object.fromEntries(HEIRS.map((h) => [h[0], h[1]])) as Record<HeirKey, string>;

export type Share = {
  key: HeirKey;
  label: string;
  count: number;
  basis: string;
  frac: F;
  sihams: number;
  pct: number;
  amount?: number | undefined;
  each?: number | undefined;
};
export type InhResult = {
  shares: Share[];
  blocked: { label: string; by: string }[];
  asl: number;
  awl: boolean;
  radd: boolean;
  treasury: F;
  net?: number | undefined;
  estateLines: { label: string; value: number }[];
  notes: string[];
};

export const ASSUMPTIONS = [
  "الجد لأب يُعامل معاملة الأب في حجب الإخوة والأخوات (ترجيح يحتاج مراجعة المحامي وفق القانون اليمني).",
  "الرد على أصحاب الفروض عدا الزوجين، فإن لم يوجد غيرهما رُدّ الباقي على الزوج/الزوجات.",
  "لا تشمل الحاسبة: الحمل، المفقود، الخنثى، الغرقى، المناسخات، الوصية الواجبة، ذوي الأرحام، والمسألة المشتركة.",
  "الوصية تُنفَّذ في حدود ثلث الباقي بعد التجهيز والديون، وما زاد يحتاج إجازة الورثة.",
];

export function solve(
  h: Heirs,
  estate?: { total?: number; funeral?: number; debts?: number; will?: number },
): InhResult {
  const c = (k: HeirKey) => Math.max(0, Math.floor(h[k] ?? 0));
  const blocked: InhResult["blocked"] = [];
  const notes: string[] = [];
  const kill = (k: HeirKey, by: string) => {
    if (c(k)) blocked.push({ label: LABEL[k], by });
    h = { ...h, [k]: 0 };
  };
  const maleDesc = () => c("sons") + c("sonsSons") > 0;
  const desc = () => maleDesc() || c("daughters") + c("sonsDaughters") > 0;
  const femDesc = () => c("daughters") + c("sonsDaughters") > 0;

  if (c("husband") && c("wives")) kill("wives", "لا يجتمع زوج وزوجة لمتوفى واحد");
  if (c("sons")) {
    kill("sonsSons", "الابن");
    kill("sonsDaughters", "الابن");
  }
  if (c("daughters") >= 2 && !c("sonsSons")) kill("sonsDaughters", "استكمال البنات الثلثين");
  if (c("father")) {
    kill("grandfather", "الأب");
    kill("gmFather", "الأب");
  }
  if (c("mother")) {
    kill("gmMother", "الأم");
    kill("gmFather", "الأم");
  }
  const sibCount =
    c("fullBrothers") + c("fullSisters") + c("patBrothers") + c("patSisters") + c("matSiblings"); // للحجب الناقص للأم
  const top = maleDesc()
    ? "الفرع الوارث المذكر"
    : c("father")
      ? "الأب"
      : c("grandfather")
        ? "الجد"
        : "";
  if (top)
    (
      [
        "fullBrothers",
        "fullSisters",
        "patBrothers",
        "patSisters",
        "fullNephews",
        "patNephews",
        "fullUncles",
        "patUncles",
        "cousins",
      ] as const
    ).forEach((k) => kill(k, top));
  if (desc() || c("father") || c("grandfather"))
    kill("matSiblings", desc() ? "الفرع الوارث" : "الأصل الوارث المذكر");
  const sisterAsaba = (k: "fullSisters" | "patSisters") => femDesc() && c(k) > 0;
  if (c("fullBrothers") || sisterAsaba("fullSisters")) {
    kill("patBrothers", c("fullBrothers") ? "الأخ الشقيق" : "الأخت الشقيقة عصبة مع البنات");
  }
  if (c("fullBrothers") || sisterAsaba("fullSisters"))
    kill("patSisters", "الأخ الشقيق أو الأخت الشقيقة العصبة");
  if (c("fullSisters") >= 2 && !c("patBrothers")) kill("patSisters", "استكمال الشقيقات الثلثين");
  const chain: HeirKey[] = [
    "fullBrothers",
    "patBrothers",
    "fullNephews",
    "patNephews",
    "fullUncles",
    "patUncles",
    "cousins",
  ];
  let found = c("fullBrothers") > 0 || sisterAsaba("fullSisters") ? 0 : -1;
  chain.forEach((k, i) => {
    if (i === 0) return;
    if (found >= 0 && i > found)
      kill(k, found === 0 ? LABEL.fullBrothers + " أو الأخت العصبة" : LABEL[chain[found]!]);
    else if (c(k) || (i === 1 && sisterAsaba("patSisters"))) found = i;
  });
  if (found >= 0 && found < 2)
    ["fullNephews", "patNephews", "fullUncles", "patUncles", "cousins"].forEach((k) =>
      kill(k as HeirKey, "الإخوة الأقرب"),
    );

  // الفروض
  const fx: { key: HeirKey; f: F; basis: string }[] = [];
  const put = (key: HeirKey, f: F, basis: string) => c(key) && fx.push({ key, f, basis });
  put(
    "husband",
    desc() ? [1, 4] : [1, 2],
    desc() ? "الربع لوجود الفرع الوارث" : "النصف لعدم الفرع الوارث",
  );
  put(
    "wives",
    desc() ? [1, 8] : [1, 4],
    desc() ? "الثمن لوجود الفرع الوارث" : "الربع لعدم الفرع الوارث",
  );
  const spouse = c("husband")
    ? ((desc() ? [1, 4] : [1, 2]) as F)
    : c("wives")
      ? ((desc() ? [1, 8] : [1, 4]) as F)
      : Z;
  if (c("mother")) {
    if (desc() || sibCount >= 2) put("mother", [1, 6], "السدس لوجود الفرع الوارث أو جمع من الإخوة");
    else if (spouse[0] && c("father")) {
      put(
        "mother",
        mul([1, 3], sub([1, 1], spouse)),
        "ثلث الباقي بعد فرض الزوج/الزوجة (العُمَريّتان)",
      );
      notes.push("مسألة عُمَريّة: للأم ثلث الباقي.");
    } else put("mother", [1, 3], "الثلث لعدم الفرع الوارث وجمع الإخوة");
  }
  const gm = (c("gmMother") ? 1 : 0) + (c("gmFather") ? 1 : 0);
  (["gmMother", "gmFather"] as const).forEach((k) =>
    put(k, [1, 6 * gm], gm > 1 ? "تشتركان في السدس" : "السدس"),
  );
  (["father", "grandfather"] as const).forEach(
    (k) =>
      desc() &&
      put(
        k,
        [1, 6],
        maleDesc() ? "السدس لوجود الفرع الوارث المذكر" : "السدس فرضًا والباقي تعصيبًا",
      ),
  );
  if (!c("sons"))
    put(
      "daughters",
      c("daughters") === 1 ? [1, 2] : [2, 3],
      c("daughters") === 1 ? "النصف للواحدة" : "الثلثان للمتعددات",
    );
  if (!c("sonsSons") && c("sonsDaughters"))
    put(
      "sonsDaughters",
      c("daughters") === 1 ? [1, 6] : c("sonsDaughters") === 1 ? [1, 2] : [2, 3],
      c("daughters") === 1 ? "السدس تكملة للثلثين" : "النصف أو الثلثان لعدم البنات",
    );
  if (!c("fullBrothers") && !femDesc())
    put(
      "fullSisters",
      c("fullSisters") === 1 ? [1, 2] : [2, 3],
      c("fullSisters") === 1 ? "النصف للواحدة" : "الثلثان للمتعددات",
    );
  if (!c("patBrothers") && !femDesc() && c("patSisters"))
    put(
      "patSisters",
      c("fullSisters") === 1 ? [1, 6] : c("patSisters") === 1 ? [1, 2] : [2, 3],
      c("fullSisters") === 1 ? "السدس تكملة للثلثين" : "النصف أو الثلثان",
    );
  put(
    "matSiblings",
    c("matSiblings") === 1 ? [1, 6] : [1, 3],
    c("matSiblings") === 1 ? "السدس للواحد" : "الثلث بالتساوي بين الذكور والإناث",
  );

  // العصبة: [ذكر، أنثى معه، وصف]
  const asabaOrder: [HeirKey, HeirKey | null, string][] = [
    ["sons", "daughters", "تعصيب: للذكر مثل حظ الأنثيين"],
    ["sonsSons", "sonsDaughters", "تعصيب: للذكر مثل حظ الأنثيين"],
    ["father", null, "الباقي تعصيبًا"],
    ["grandfather", null, "الباقي تعصيبًا"],
    ["fullBrothers", "fullSisters", "تعصيب: للذكر مثل حظ الأنثيين"],
    ["fullSisters", null, "عصبة مع الغير (مع البنات)"],
    ["patBrothers", "patSisters", "تعصيب: للذكر مثل حظ الأنثيين"],
    ["patSisters", null, "عصبة مع الغير (مع البنات)"],
    ["fullNephews", null, "الباقي تعصيبًا"],
    ["patNephews", null, "الباقي تعصيبًا"],
    ["fullUncles", null, "الباقي تعصيبًا"],
    ["patUncles", null, "الباقي تعصيبًا"],
    ["cousins", null, "الباقي تعصيبًا"],
  ];
  let sum = fx.reduce((a, s) => add(a, s.f), Z);
  let awl = false,
    radd = false,
    treasury: F = Z;
  const asaba = asabaOrder.find(
    ([m]) => c(m) > 0 && (m !== "fullSisters" && m !== "patSisters" ? true : femDesc()),
  );
  const out = new Map<HeirKey, { f: F; basis: string }>();
  fx.forEach((s) => out.set(s.key, { f: s.f, basis: s.basis }));
  if (sum[0] > sum[1]) {
    awl = true;
    fx.forEach((s) =>
      out.set(s.key, { f: nf(s.f[0] * sum[1], s.f[1] * sum[0]), basis: s.basis + " (بعد العَول)" }),
    );
    notes.push(`عالت المسألة: مجموع الفروض ${sum[0]}/${sum[1]}.`);
    sum = [1, 1];
  }
  const rest = sub([1, 1], sum);
  if (rest[0] > 0) {
    if (asaba) {
      const [m, f, basis] = asaba;
      const units = c(m) * 2 + (f ? c(f) : 0);
      const one = asaba[1] === null && (m === "fullSisters" || m === "patSisters") ? c(m) : units;
      const prev = (k: HeirKey) => out.get(k)?.f ?? Z;
      if (f && c(f)) {
        out.set(m, { f: add(prev(m), mul(rest, [c(m) * 2, units])), basis });
        out.set(f, { f: mul(rest, [c(f), units]), basis });
      } else
        out.set(m, {
          f: add(prev(m), mul(rest, [one, one])),
          basis: out.has(m) ? out.get(m)!.basis + " + الباقي تعصيبًا" : basis,
        });
    } else {
      const pool = fx.filter((s) => s.key !== "husband" && s.key !== "wives");
      const targets = pool.length ? pool : fx;
      if (targets.length) {
        radd = true;
        const fixedSp = pool.length ? spouse : Z;
        const base = targets.reduce((a, s) => add(a, out.get(s.key)!.f), Z);
        const avail = sub([1, 1], fixedSp);
        targets.forEach((s) =>
          out.set(s.key, {
            f: mul(avail, nf(out.get(s.key)!.f[0] * base[1], out.get(s.key)!.f[1] * base[0])),
            basis: out.get(s.key)!.basis + " + الرد",
          }),
        );
        notes.push("رُدّ الفائض على أصحاب الفروض بنسبة فروضهم.");
      } else {
        treasury = [1, 1];
        notes.push("لا وارث من المدخلين؛ تؤول التركة لذوي الأرحام أو بيت المال — راجع المحامي.");
      }
    }
  }

  // تصفية التركة
  const estateLines: InhResult["estateLines"] = [];
  let net: number | undefined;
  if (estate?.total && estate.total > 0) {
    const afterDebts = Math.max(0, estate.total - (estate.funeral ?? 0) - (estate.debts ?? 0));
    const will = Math.min(estate.will ?? 0, afterDebts / 3);
    if ((estate.will ?? 0) > will) notes.push("خُفّضت الوصية إلى ثلث الباقي.");
    net = afterDebts - will;
    estateLines.push(
      { label: "إجمالي التركة", value: estate.total },
      { label: "التجهيز والدفن", value: estate.funeral ?? 0 },
      { label: "الديون", value: estate.debts ?? 0 },
      { label: "الوصية المنفذة", value: will },
      { label: "الصافي للقسمة", value: net },
    );
  }
  const list = [...out.entries()].filter(([, v]) => v.f[0] > 0);
  const asl = list.reduce((a, [k, v]) => lcm(a, nf(v.f[0], v.f[1] * c(k))[1]), 1);
  const shares: Share[] = list.map(([key, v]) => ({
    key,
    label: LABEL[key],
    count: c(key),
    basis: v.basis,
    frac: v.f,
    sihams: (v.f[0] * asl) / v.f[1],
    pct: (v.f[0] / v.f[1]) * 100,
    amount: net !== undefined ? (net * v.f[0]) / v.f[1] : undefined,
    each: net !== undefined ? (net * v.f[0]) / v.f[1] / c(key) : undefined,
  }));
  return { shares, blocked, asl, awl, radd, treasury, net, estateLines, notes };
}
