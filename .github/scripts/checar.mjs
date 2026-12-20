// Camada 3: confere o que o painel enviou antes de ir para o site.
import { readFileSync, existsSync, statSync } from "node:fs";
import { execSync } from "node:child_process";

const erros = [];
const err = m => erros.push(m);

// 1) O painel só pode mexer em apps.json, config.json e img/
const mudou = execSync("git diff --name-only HEAD~1 HEAD").toString().trim().split("\n").filter(Boolean);
for (const f of mudou) if (!/^(apps\.json|config\.json|img\/[\w.\-\/]+)$/.test(f)) err(`Arquivo não permitido: ${f}`);

// 2) apps.json
let apps = [];
try { apps = JSON.parse(readFileSync("apps.json", "utf8")); } catch (e) { err("apps.json inválido: " + e.message); }
if (!Array.isArray(apps)) err("apps.json tem que ser uma lista");
else {
  if (apps.length > 100) err("Máximo de 100 apps");
  const ids = new Set();
  const txt = (a, k, max, obrig) => { const v = a[k]; if (v == null || v === "") { if (obrig) err(`${a.id}: falta ${k}`); return; } if (typeof v !== "string" || v.length > max) err(`${a.id}: ${k} inválido`); };
  const img = (a, p) => { if (!/^img\/[a-z0-9-]+\/[\w.-]+\.(webp|png|jpg|jpeg)$/i.test(p)) return err(`${a.id}: imagem com caminho inválido ${p}`); if (!existsSync(p)) return err(`${a.id}: imagem não encontrada ${p}`); if (statSync(p).size > 2e6) err(`${a.id}: imagem maior que 2 MB ${p}`); };
  for (const a of apps) {
    if (!a || typeof a !== "object") { err("Item inválido"); continue; }
    if (!/^[a-z0-9-]{1,30}$/.test(a.id || "")) { err(`id inválido: ${a.id}`); continue; }
    if (ids.has(a.id)) err(`id repetido: ${a.id}`); ids.add(a.id);
    txt(a, "name", 40, true); txt(a, "cat", 20, true); txt(a, "ver", 20); txt(a, "size", 12); txt(a, "android", 40);
    txt(a, "short", 80); txt(a, "desc", 1200); txt(a, "news", 600);
    if (!["Música", "Ferramentas", "Jogos", "Outros"].includes(a.cat)) err(`${a.id}: categoria inválida`);
    if (!/^https:\/\/github\.com\/1Hacker-anonimo\/[\w.-]+\/releases\/(download\/[\w.%+-]+\/[\w.%+-]+\.apk|latest)$/i.test(a.download || "")) err(`${a.id}: link de download não é do seu GitHub`);
    for (const k of ["c1", "c2"]) if (a[k] && !/^#[0-9a-f]{6}$/i.test(a[k])) err(`${a.id}: cor inválida`);
    if (a.feats && (!Array.isArray(a.feats) || a.feats.length > 15 || a.feats.some(f => typeof f !== "string" || f.length > 40))) err(`${a.id}: recursos inválidos`);
    if (a.iconImg) img(a, a.iconImg);
    if (a.shots && (!Array.isArray(a.shots) || a.shots.length > 6)) err(`${a.id}: no máximo 6 fotos`);
    else for (const s of a.shots || []) img(a, s);
    for (const k of Object.keys(a)) if (!["id","name","cat","ver","size","android","c1","c2","iconImg","short","desc","news","feats","download","shots","illus","featured","hidden"].includes(k)) err(`${a.id}: campo desconhecido ${k}`);
  }
}

// 3) config.json
if (existsSync("config.json")) {
  try {
    const c = JSON.parse(readFileSync("config.json", "utf8"));
    if (c.instagram && !/^[A-Za-z0-9._]{1,30}$/.test(c.instagram)) err("config: @ do Instagram inválido");
    if (c.aviso && (typeof c.aviso !== "string" || c.aviso.length > 140)) err("config: aviso muito longo");
    if (c.rodape && (typeof c.rodape !== "string" || c.rodape.length > 80)) err("config: rodapé muito longo");
    if (c.logo) { if (!/^img\/loja\/[\w.-]+\.(webp|png|jpg|jpeg)$/i.test(c.logo)) err("config: caminho do logo inválido"); else if (!existsSync(c.logo)) err("config: logo não encontrado"); else if (statSync(c.logo).size > 2e6) err("config: logo maior que 2 MB"); }
    for (const k of Object.keys(c)) if (!["instagram", "aviso", "rodape", "logo"].includes(k)) err(`config: campo desconhecido ${k}`);
  } catch (e) { err("config.json inválido: " + e.message); }
}

if (erros.length) { console.log("BARRADO pela checagem:\n- " + erros.join("\n- ")); process.exit(1); }
console.log(`Tudo certo: ${apps.length} app(s), ${mudou.length} arquivo(s) mudado(s).`);
