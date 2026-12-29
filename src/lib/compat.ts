/**
 * PC Builder compatibility engine.
 * Pure functions that work ONLY from verified specification data (product_specifications),
 * never from product names. Missing spec data yields "verify" rather than a guess.
 */
export type Status = "compatible" | "warning" | "incompatible" | "verify";
export type Specs = Record<string, string>;
export type BuildPart = { type: string; name: string; specs: Specs; verified: boolean; quantity?: number };
export type Check = { rule: string; status: Status; message: string };

export const COMPONENT_TYPES = [
  { key: "cpu", label: "Processor", categories: ["processors"], required: true },
  { key: "motherboard", label: "Motherboard", categories: ["motherboards"], required: true },
  { key: "ram", label: "Memory (RAM)", categories: ["memory-ram"], required: true },
  { key: "gpu", label: "Graphics Card", categories: ["graphics-cards"], required: false },
  { key: "storage", label: "Storage", categories: ["storage"], required: true },
  { key: "psu", label: "Power Supply", categories: ["power-supplies"], required: true },
  { key: "case", label: "Computer Case", categories: ["computer-cases"], required: true },
  { key: "cooler", label: "CPU Cooler", categories: ["air-coolers", "liquid-cooling"], required: false },
  { key: "fans", label: "Case Fans", categories: ["case-fans"], required: false },
] as const;

const num = (v?: string) => {
  if (!v) return NaN;
  const m = v.match(/[\d.]+/);
  return m ? parseFloat(m[0]) : NaN;
};
const list = (v?: string) => (v ? v.split(/[,/;]+/).map((s) => s.trim().toUpperCase()).filter(Boolean) : []);
const norm = (v?: string) => (v ?? "").trim().toUpperCase().replace(/[\s_]/g, "-");
const connectors = (v?: string) => {
  const out: Record<string, number> = {};
  if (!v) return out;
  for (const part of v.split(/[,+;]+/)) {
    const m = part.trim().match(/^(\d+)\s*x\s*(\d+)-?pin/i);
    if (m) out[`${m[2]}-pin`] = (out[`${m[2]}-pin`] ?? 0) + parseInt(m[1]);
  }
  return out;
};

export function runChecks(parts: BuildPart[]): { checks: Check[]; overall: Status; missing: string[] } {
  const by = (t: string) => parts.find((p) => p.type === t);
  const missing = COMPONENT_TYPES.filter((t) => t.required && !by(t.key)).map((t) => t.label);
  const unverified = parts.filter((part) => !part.verified);
  if (unverified.length) {
    return {
      checks: [{
        rule: "Product specifications",
        status: "verify",
        message: `Compatibility checks are withheld until these products are verified against manufacturer data: ${unverified.map((part) => part.name).join(", ")}.`,
      }],
      overall: "verify",
      missing,
    };
  }
  const cpu = by("cpu"), mb = by("motherboard"), ram = by("ram"), gpu = by("gpu"), psu = by("psu"),
    pcase = by("case"), cooler = by("cooler"), storage = parts.filter((p) => p.type === "storage");
  const checks: Check[] = [];
  const add = (rule: string, status: Status, message: string) => checks.push({ rule, status, message });
  const missingSpec = (rule: string, what: string) => add(rule, "verify", `Specification data missing (${what}). Please verify manually or contact our team.`);

  if (cpu && mb) {
    const a = norm(cpu.specs["Socket"]), b = norm(mb.specs["Socket"]);
    if (!a || !b) missingSpec("CPU ↔ Motherboard socket", "socket");
    else if (a === b) add("CPU ↔ Motherboard socket", "compatible", `Both use socket ${cpu.specs["Socket"]}.`);
    else add("CPU ↔ Motherboard socket", "incompatible", `${cpu.name} uses socket ${cpu.specs["Socket"]} but ${mb.name} has socket ${mb.specs["Socket"]}. They cannot be installed together.`);

    const chips = list(cpu.specs["Compatible Chipsets"]);
    const chip = (mb.specs["Chipset"] ?? "").toUpperCase();
    if (a === b) {
      if (!chips.length || !chip) add("CPU ↔ Motherboard chipset", "verify", "Chipset support list is missing — a BIOS update may be required. Verify on the manufacturer's CPU support list.");
      else if (chips.includes(chip)) add("CPU ↔ Motherboard chipset", "compatible", `Chipset ${mb.specs["Chipset"]} is on the processor's supported chipset list.`);
      else add("CPU ↔ Motherboard chipset", "incompatible", `Chipset ${mb.specs["Chipset"]} is not supported by this processor (supported: ${cpu.specs["Compatible Chipsets"]}).`);
    }
  }

  if (ram && mb) {
    const rt = norm(ram.specs["Type"]), mt = list(mb.specs["Memory Type"]).map(norm);
    if (!rt || !mt.length) missingSpec("RAM ↔ Motherboard memory type", "memory type");
    else if (mt.includes(rt)) add("RAM ↔ Motherboard memory type", "compatible", `${ram.specs["Type"]} memory is supported by the motherboard.`);
    else add("RAM ↔ Motherboard memory type", "incompatible", `Motherboard supports ${mb.specs["Memory Type"]} but the selected RAM is ${ram.specs["Type"]}. DDR generations are physically and electrically incompatible.`);

    const ramQty = Math.max(1, ram.quantity ?? 1);
    const cap = num(ram.specs["Capacity"]) * ramQty, max = num(mb.specs["Max Memory"]);
    if (isNaN(cap) || isNaN(max)) missingSpec("RAM capacity limit", "capacity / max memory");
    else if (cap <= max) add("RAM capacity limit", "compatible", `${cap} GB is within the motherboard limit of ${max} GB.`);
    else add("RAM capacity limit", "incompatible", `${cap} GB exceeds the motherboard maximum of ${max} GB.`);

    const mods = num(ram.specs["Modules"]) * ramQty, slots = num(mb.specs["Memory Slots"]);
    if (!isNaN(mods) && !isNaN(slots)) {
      if (mods <= slots) add("RAM slots", "compatible", `${mods} module(s) fit in ${slots} slots.`);
      else add("RAM slots", "incompatible", `${mods} modules need more slots than the ${slots} available.`);
    }
  }
  if (ram && cpu) {
    const ct = list(cpu.specs["Memory Support"]).map(norm), rt = norm(ram.specs["Type"]);
    if (ct.length && rt && !ct.includes(rt)) add("RAM ↔ CPU memory controller", "incompatible", `This processor supports ${cpu.specs["Memory Support"]} only, not ${ram.specs["Type"]}.`);
  }

  if (mb && pcase) {
    const ff = norm(mb.specs["Form Factor"]), sup = list(pcase.specs["Form Factor Support"]).map(norm);
    if (!ff || !sup.length) missingSpec("Case ↔ Motherboard form factor", "form factor");
    else if (sup.includes(ff)) add("Case ↔ Motherboard form factor", "compatible", `${mb.specs["Form Factor"]} boards are supported by this case.`);
    else add("Case ↔ Motherboard form factor", "incompatible", `${pcase.name} supports ${pcase.specs["Form Factor Support"]} but the motherboard is ${mb.specs["Form Factor"]}.`);
  }

  if (gpu && pcase) {
    const gl = num(gpu.specs["Length"]), cl = num(pcase.specs["Max GPU Length"]);
    if (isNaN(gl) || isNaN(cl)) missingSpec("GPU ↔ Case clearance", "GPU length / case clearance");
    else if (gl <= cl - 10) add("GPU ↔ Case clearance", "compatible", `GPU length ${gl} mm fits within ${cl} mm clearance.`);
    else if (gl <= cl) add("GPU ↔ Case clearance", "warning", `GPU length ${gl} mm leaves under 10 mm to the ${cl} mm limit; front fans or radiators may interfere.`);
    else add("GPU ↔ Case clearance", "incompatible", `GPU is ${gl} mm long but the case only allows ${cl} mm.`);
  }

  if (psu && (cpu || gpu)) {
    const w = num(psu.specs["Wattage"]);
    const draw = (cpu ? num(cpu.specs["TDP"]) || 0 : 0) + (gpu ? num(gpu.specs["Power Draw"]) || 0 : 0) + 100;
    if (isNaN(w)) missingSpec("PSU wattage", "wattage");
    else {
      const rec = gpu ? num(gpu.specs["Recommended PSU"]) : NaN;
      if (!isNaN(rec) && w < rec) add("PSU wattage", "incompatible", `The graphics card manufacturer recommends at least ${rec} W; this PSU provides ${w} W.`);
      else if (w < draw) add("PSU wattage", "incompatible", `Estimated peak load is ${draw} W (CPU + GPU + 100 W system) which exceeds the ${w} W PSU.`);
      else if (w < draw * 1.25) add("PSU wattage", "warning", `Estimated load ${draw} W leaves less than 25% headroom on a ${w} W PSU. A larger PSU is recommended.`);
      else add("PSU wattage", "compatible", `Estimated load ${draw} W is comfortably below ${w} W.`);
    }
  }

  if (psu && gpu) {
    const need = connectors(gpu.specs["Power Connectors"]), have = connectors(psu.specs["PCIe Connectors"]);
    if (!Object.keys(need).length && !gpu.specs["Power Connectors"]) missingSpec("PSU connectors", "GPU power connectors");
    else if (!Object.keys(need).length) add("PSU connectors", "compatible", "Graphics card needs no additional power connector.");
    else if (!Object.keys(have).length) missingSpec("PSU connectors", "PSU PCIe connectors");
    else {
      const problems: string[] = [], adapters: string[] = [];
      for (const [t, n] of Object.entries(need)) {
        if ((have[t] ?? 0) >= n) continue;
        if (t === "16-pin" && (have["8-pin"] ?? 0) >= 3) adapters.push("16-pin (12VHPWR) needs the 3×/4× 8-pin adapter supplied with the GPU");
        else problems.push(`${n}× ${t} required, PSU offers ${have[t] ?? 0}`);
      }
      if (problems.length) add("PSU connectors", "incompatible", `Missing PCIe power connectors: ${problems.join("; ")}.`);
      else if (adapters.length) add("PSU connectors", "warning", `${adapters.join("; ")}. Native cables are preferred.`);
      else add("PSU connectors", "compatible", "PSU provides all required PCIe power connectors.");
    }
  }

  if (cooler && cpu) {
    const s = list(cooler.specs["Supported Sockets"]).map(norm), c = norm(cpu.specs["Socket"]);
    if (!s.length || !c) missingSpec("Cooler ↔ CPU socket", "supported sockets");
    else if (s.includes(c)) add("Cooler ↔ CPU socket", "compatible", `Cooler supports socket ${cpu.specs["Socket"]}.`);
    else add("Cooler ↔ CPU socket", "incompatible", `Cooler supports ${cooler.specs["Supported Sockets"]} but the CPU uses ${cpu.specs["Socket"]}.`);
    const rating = num(cooler.specs["TDP Rating"]), tdp = num(cpu.specs["TDP"]);
    if (!isNaN(rating) && !isNaN(tdp)) {
      if (rating < tdp) add("Cooler thermal rating", "warning", `Cooler is rated for ${rating} W while the CPU is ${tdp} W TDP; expect throttling under load.`);
      else add("Cooler thermal rating", "compatible", `Cooler rating ${rating} W covers the CPU's ${tdp} W TDP.`);
    }
  }

  if (cooler && pcase) {
    if (norm(cooler.specs["Type"]) === "LIQUID") {
      const rad = num(cooler.specs["Radiator Size"]), sup = list(pcase.specs["Radiator Support"]).map(num);
      if (isNaN(rad) || !sup.length) missingSpec("Radiator ↔ Case support", "radiator size");
      else if (sup.includes(rad)) add("Radiator ↔ Case support", "compatible", `Case supports a ${rad} mm radiator.`);
      else add("Radiator ↔ Case support", "incompatible", `Case does not list ${rad} mm radiator support (${pcase.specs["Radiator Support"]}).`);
    } else {
      const h = num(cooler.specs["Height"]), mx = num(pcase.specs["Max Cooler Height"]);
      if (isNaN(h) || isNaN(mx)) missingSpec("Cooler ↔ Case clearance", "height");
      else if (h <= mx) add("Cooler ↔ Case clearance", "compatible", `Cooler height ${h} mm fits the ${mx} mm limit.`);
      else add("Cooler ↔ Case clearance", "incompatible", `Cooler is ${h} mm tall but the case allows ${mx} mm.`);
    }
  }

  if (mb && storage.length) {
    const nvme = storage
      .filter((s) => /NVME|M\.?2/i.test(s.specs["Interface"] ?? ""))
      .reduce((sum, s) => sum + Math.max(1, s.quantity ?? 1), 0);
    const sata = storage
      .filter((s) => /SATA/i.test(s.specs["Interface"] ?? ""))
      .reduce((sum, s) => sum + Math.max(1, s.quantity ?? 1), 0);
    const m2 = num(mb.specs["M.2 Slots"]), sp = num(mb.specs["SATA Ports"]);
    if (nvme) {
      if (isNaN(m2)) missingSpec("Storage ↔ M.2 slots", "M.2 slots");
      else if (nvme <= m2) add("Storage ↔ M.2 slots", "compatible", `${nvme} NVMe drive(s) fit in ${m2} M.2 slot(s).`);
      else add("Storage ↔ M.2 slots", "incompatible", `${nvme} NVMe drives selected but only ${m2} M.2 slot(s) available.`);
    }
    if (sata) {
      if (isNaN(sp)) missingSpec("Storage ↔ SATA ports", "SATA ports");
      else if (sata <= sp) add("Storage ↔ SATA ports", "compatible", `${sata} SATA drive(s) fit the ${sp} SATA ports.`);
      else add("Storage ↔ SATA ports", "incompatible", `${sata} SATA drives selected but only ${sp} ports available.`);
    }
  }

  const rank: Record<Status, number> = { compatible: 0, verify: 1, warning: 2, incompatible: 3 };
  let overall: Status = "compatible";
  for (const c of checks) if (rank[c.status] > rank[overall]) overall = c.status;
  if (!checks.length) overall = "verify";
  return { checks, overall, missing };
}
