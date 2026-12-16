import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

test("profissional cadastra paciente, ficha, radiografia, agenda e documento", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const patientName = "Paciente Fictícia de Teste";

  await page.goto("/register");
  const wordmark = page.locator(".ed-brand:visible");
  await expect(wordmark).toHaveText("endodelivery.");
  const typography = (el: Element) => [el, el.querySelector("span")!, el.querySelector("b")!].map(node => {
    const style = getComputedStyle(node);
    return [style.fontSize, style.fontWeight, style.letterSpacing, style.color];
  });
  const registrationStyle = await wordmark.evaluate(typography);
  await page.getByLabel("Seu nome profissional").fill("Dra. Exemplo Fictício");
  await page.getByLabel("E-mail", { exact: true }).fill(`ui-${randomUUID()}@example.test`);
  await page.getByLabel(/^Senha/).fill("Teste-ficticio-2026!");
  await page.getByLabel("Confirme a senha").fill("Teste-ficticio-2026!");
  await page.getByRole("button", { name: "Criar minha conta" }).click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(page.getByRole("heading", { name: "Olá, Exemplo!" })).toBeVisible();
  await expect(page.getByText("Seu mês em números")).toBeVisible();
  await expect(wordmark).toHaveText("endodelivery.");
  expect(await wordmark.evaluate(typography)).toEqual(registrationStyle);
  await expect(page.getByText("Veja como está sua rotina clínica.")).toHaveCount(0);
  await expect(page.getByText("Nenhum compromisso nesta data")).toHaveCSS("font-weight", "400");
  const mobile = testInfo.project.name === "mobile";
  const nav = page.getByRole("navigation");
  await expect(nav).toHaveCSS("display", mobile ? "grid" : "flex");
  await expect(page.locator(".ed-bar")).toHaveCSS("display", "flex");
  await expect(page.locator(".ed-dashboard")).toHaveCSS("display", "grid");
  await expect(page.locator(".ed-revenue")).toHaveCSS("background-image", /gradient/);
  await expect(page.locator(".ed-date input")).toHaveCSS("opacity", "0");
  const tops = await nav.locator("a:visible").evaluateAll(links =>
    links.map(link => Math.round(link.getBoundingClientRect().top)));
  expect(tops).toHaveLength(mobile ? 5 : 6);
  expect(new Set(tops).size).toBe(1);
  if (mobile) {
    await expect(nav).toHaveCSS("position", "fixed");
    await expect(nav).toHaveCSS("bottom", "0px");
    const docs = page.getByRole("navigation").getByText("Documentos");
    expect(await docs.evaluate(node => window.innerWidth - node.getBoundingClientRect().right)).toBeGreaterThan(5);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await expect(page.locator(".ed-shortcuts")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Agenda de hoje" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Abrir finanças de/ })).toBeVisible();
  await page.getByRole("button", { name: /Clínicas/ }).click();
  await expect(page.getByRole("dialog", {name:"Clínicas do mês"})).toBeVisible();
  await page.getByRole("button", {name:"Fechar janela"}).click();
  await page.getByRole("navigation").getByRole("link", { name: "Finanças", exact: true }).click();
  await page.getByRole("button", { name: "Novo lançamento" }).click();
  const charge = page.getByRole("dialog");
  await charge.getByLabel("Procedimento").fill("Tratamento fictício");
  await charge.getByLabel("Valor total (R$)").fill("450,00");
  await charge.getByLabel("Já recebido (R$)").fill("150,00");
  await charge.getByRole("button", { name: "Salvar lançamento" }).click();
  await expect(charge).not.toBeVisible();
  await expect(page.getByText("Tratamento fictício")).toBeVisible();
  await page.getByRole("link", { name: "Início", exact:true }).click();
  const revenue = page.getByRole("region", { name: "Faturamento" });
  await expect(revenue).toContainText("300,00");
  await page.getByRole("button", { name:"Ocultar valores" }).click();
  await expect(revenue).not.toContainText("300,00");
  await page.getByRole("button", { name:"Mostrar valores" }).click();
  await page.getByRole("link", { name:"Pacientes", exact:true }).click();
  await expect(page).toHaveURL(/\/patients$/);
  await expect(page.getByRole("heading", { name: "Pacientes", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Novo paciente", exact: true }).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nome completo").fill(patientName);
  await dialog.getByLabel("Profissional indicador").fill("Dr. Indicador Fictício");
  await dialog.getByLabel("Data de nascimento").fill("1990-01-15");
  await dialog.getByRole("button", { name: "Cadastrar paciente", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await page.getByRole("link").filter({ hasText: patientName }).click();
  await expect(page.getByRole("heading", { name: patientName, exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Início", exact:true }).click();
  await page.getByRole("button", { name: "Novo caso" }).click();
  await page.getByRole("dialog").getByRole("link").filter({ hasText:patientName }).click();
  await expect(page.getByRole("dialog", { name:"Novo atendimento" })).toBeVisible();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Data do atendimento").fill("2026-10-24");
  await dialog.getByLabel("Elemento dentário").fill("36");
  await dialog.getByLabel("Tratamento realizado").fill("Registro clínico fictício");
  await expect(dialog.getByLabel("Canal 1", {exact:true})).toBeHidden();
  await dialog.getByRole("radio", { name:"Sim" }).check();
  await dialog.getByLabel("Canal 1", { exact: true }).fill("MV");
  await dialog.getByLabel("Odontometria canal 1", { exact: true }).fill("21 mm");
  await dialog.getByLabel("LAF canal 1", { exact: true }).fill("35");
  await dialog.getByLabel("Cimento utilizado").fill("Material fictício");
  await dialog.getByLabel("Irrigante").fill("Registro fictício");
  await dialog.getByRole("button", { name: "Salvar atendimento" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("heading", { name: "Registro clínico fictício" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "21 mm", exact: true })).toBeVisible();
  await page.getByRole("button", { name:"Lançar valor" }).click();
  await expect(page.getByRole("dialog").getByLabel("Procedimento")).toHaveValue("Registro clínico fictício");
  await expect(page.getByRole("dialog").getByLabel("Data do atendimento")).toHaveValue("2026-10-24");
  await page.getByRole("dialog").getByRole("button", { name:"Cancelar" }).click();

  await page.getByRole("button", { name: "Adicionar radiografia", exact: true }).click();
  dialog = page.getByRole("dialog");
  const image = await sharp({ create: { width: 160, height: 120, channels: 3, background: "#64748b" } }).png().toBuffer();
  await dialog.getByLabel(/^Imagem da radiografia/).setInputFiles({ name: "radiografia-ficticia.png", mimeType: "image/png", buffer: image });
  await dialog.getByLabel("Legenda", { exact: true }).fill("Imagem inteiramente fictícia");
  await dialog.getByRole("button", { name: "Adicionar radiografia", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("img", { name: "Imagem inteiramente fictícia" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Registro clínico fictício" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Imagem inteiramente fictícia" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  if (process.env.CAPTURE_UI === "1") await page.screenshot({ path: testInfo.outputPath("prontuario.png"), fullPage: true });

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Relatório PDF", exact: true }).click();
  const report = await download;
  expect(report.suggestedFilename()).toMatch(/\.pdf$/);
  expect(await report.failure()).toBeNull();

  // One tooth, three dated sessions, including a continuation after reopening the chart.
  await page.getByRole("button", { name:"Novo atendimento", exact:true }).first().click();
  const session = page.getByRole("dialog");
  await session.getByLabel("Data do atendimento").fill("2026-11-02");
  await session.getByLabel("Elemento dentário").fill("26");
  await session.getByLabel("Tratamento realizado").fill("Tratamento em sessões");
  await session.getByRole("radio", {name:"Não", exact:true}).check();
  await expect(session.getByLabel("Cimento utilizado")).toBeHidden();
  await session.getByLabel("Medicação intracanal").selectOption("Outra");
  await session.getByLabel("Qual medicação?").fill("Material de teste");
  await session.getByRole("button", {name:"Adicionar nova sessão"}).click();
  await expect(session.getByText("2ª sessão", {exact:true})).toBeVisible();
  await expect(session.getByLabel("Elemento dentário")).toHaveValue("26");
  await session.getByLabel("Data do atendimento").fill("2026-11-03");
  await session.getByRole("radio", {name:"Não", exact:true}).check();
  await session.getByLabel("Medicação intracanal").selectOption("Sem medicação");
  await session.getByRole("button", {name:"Salvar sessão"}).click();
  await expect(session).not.toBeVisible();
  await page.reload();
  await page.getByRole("button", {name:"Adicionar nova sessão"}).click();
  await expect(session.getByText("3ª sessão", {exact:true})).toBeVisible();
  await session.getByRole("button", {name:"Cancelar"}).click();
  await page.getByRole("article").filter({hasText:"2ª sessão"}).getByRole("button",{name:"Editar", exact:true}).click();
  await expect(session.getByLabel("Medicação intracanal")).toHaveValue("Sem medicação");
  await session.getByRole("button", {name:"Adicionar nova sessão"}).click();
  await expect(session.getByText("3ª sessão", {exact:true})).toBeVisible();
  await session.getByLabel("Data do atendimento").fill("2026-11-04");
  await session.getByRole("radio", {name:"Sim", exact:true}).check();
  await expect(session.getByLabel("Medicação intracanal")).toHaveCount(0);
  await session.getByLabel("Canal 1", {exact:true}).fill("P");
  await session.getByLabel("LAF canal 1").fill("30");
  await session.getByRole("button", {name:"Salvar atendimento"}).click();
  await expect(session).not.toBeVisible();
  await page.reload();
  await expect(page.getByText("3ª sessão", {exact:true})).toBeVisible();
  await expect(page.getByText("Material de teste", {exact:false})).toBeVisible();
  await expect(page.getByRole("button", {name:"Adicionar nova sessão"})).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();

  await page.getByRole("link", { name:"Orçamentos e tratamentos a fazer" }).click();
  await page.getByRole("button", { name:"Novo orçamento" }).click();
  await page.getByRole("button", { name:"Adicionar dente 16",exact:true }).click();
  await page.getByLabel("Procedimento", {exact:true}).fill("Exemplo de orçamento");
  await page.getByLabel("Valor (R$)", {exact:true}).fill("475,50");
  await expect(page.getByText(/475,50/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.getByRole("button", {name:"Salvar orçamento"}).click();
  const quoteFile = page.waitForEvent("download");
  await page.getByRole("button",{name:"Baixar PDF"}).click();
  expect((await quoteFile).suggestedFilename()).toMatch(/\.pdf$/);
  page.once("dialog",d=>d.accept());
  await page.getByRole("button",{name:"Aprovar orçamento"}).click();
  await page.getByRole("button",{name:"Iniciar tratamento"}).click();
  await expect(session.getByLabel("Elemento dentário")).toHaveValue("16");
  await expect(session.getByLabel("Tratamento realizado")).toHaveValue("Exemplo de orçamento");
  await session.getByRole("radio",{name:"Sim",exact:true}).check();
  await session.getByRole("button",{name:"Salvar atendimento"}).click();
  await expect(page.getByText("Nenhum tratamento a fazer")).toBeVisible();
  await page.locator('a[href="/agenda"]:visible').first().click();
  await expect(page.getByRole("heading", { name: "Sua agenda", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Novo compromisso", exact: true }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Paciente", exact: true }).selectOption({ label: patientName });
  await dialog.getByLabel("Horário", { exact: true }).fill("09:30");
  await dialog.getByLabel("Clínica", { exact: true }).fill("Clínica Fictícia");
  await dialog.getByLabel("Procedimento", { exact: true }).fill("Atendimento de teste");
  await dialog.getByRole("button", { name: "Agendar compromisso" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("heading", { name: patientName, exact: true })).toBeVisible();
  await page.getByLabel("Status do compromisso de 09:30").selectOption("completed");
  await expect(page.getByLabel("Status do compromisso de 09:30")).toHaveValue("completed");

  await page.locator('a[href="/documents"]:visible').first().click();
  await expect(page.getByRole("heading", { name: "Seus modelos", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Novo documento", exact: true }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Tipo", exact: true }).selectOption("post_op");
  await dialog.getByRole("combobox", { name: "Paciente (opcional)", exact: true }).selectOption({ label: patientName });
  await dialog.getByLabel("Título", { exact: true }).fill("Orientação fictícia");
  await dialog.getByLabel(/^Conteúdo/).fill("Documento de teste para {{paciente}}. Sem finalidade clínica.");
  await dialog.getByRole("button", { name: "Salvar documento", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("heading", { name: "Orientação fictícia", exact: true })).toBeVisible();
  const documentDownload = page.waitForEvent("download");
  await page.getByRole("link", { name: "PDF", exact: true }).click();
  expect((await documentDownload).suggestedFilename()).toMatch(/\.pdf$/);

  await page.locator('a[href="/profile"]:visible').first().click();
  await page.getByLabel("CRO", { exact: true }).fill("TESTE 00000");
  await page.getByLabel("Especialidade", { exact: true }).fill("Endodontia");
  await page.getByRole("button", { name: "Salvar perfil", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Perfil salvo" })).toBeVisible();
  await page.getByRole("button", { name: "Escuro", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.getByLabel("CRO", { exact: true })).toHaveValue("TESTE 00000");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  if (process.env.CAPTURE_UI === "1") await page.screenshot({ path: testInfo.outputPath("perfil-escuro.png"), fullPage: true });
  await expect.poll(() => page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.active))).toBeTruthy();
  const cachedPublicPaths = await page.evaluate(async () => {
    const paths: string[] = [];
    for (const key of await caches.keys()) {
      if (!key.startsWith("endodelivery-public-")) continue;
      for (const request of await (await caches.open(key)).keys()) paths.push(new URL(request.url).pathname);
    }
    return paths;
  });
  expect(cachedPublicPaths).toContain("/brand/mark.svg");
  expect(cachedPublicPaths.some((path) => path.startsWith("/api/") || path.startsWith("/patients"))).toBeFalsy();
  await page.getByRole("button", { name: "Sair da conta", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(wordmark).toHaveText("endodelivery.");
  expect(errors).toEqual([]);
});

test("a roda gira enquanto a autenticação está pendente e desaparece ao terminar", async ({page}) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/auth/me", async route => {
    await pending;
    await route.fulfill({status:401, json:{error:"Sessão ausente"}});
  });
  const ring = page.locator(".auth-wait .loading-state .ed-rotor");
  try {
    await page.goto("/inicio", {waitUntil:"domcontentloaded"});
    await expect(ring).toBeVisible();
    for (const reducedMotion of ["no-preference","reduce"] as const) {
      await page.emulateMedia({reducedMotion});
      const rotation = () => ring.evaluate(el => getComputedStyle(el).transform);
      await expect(ring).toHaveCSS("animation-iteration-count", "infinite");
      await expect(ring).toHaveCSS("animation-play-state", "running");
      await expect(ring).toHaveCSS("animation-timing-function", "linear");
      await expect(ring).toHaveCSS("animation-duration", reducedMotion === "reduce" ? "2.4s" : "1s");
      // A tick every 200 ms still passes a simple rotation check. Sample consecutive paints.
      const positions = await ring.evaluate(async el => {
        const transforms = new Set<string>();
        for (let i = 0; i < 12; i++) {
          await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
          transforms.add(getComputedStyle(el).transform);
        }
        return transforms.size;
      });
      expect(positions).toBeGreaterThan(5);
      await expect(ring).toHaveCSS("border-right-color","rgba(0, 0, 0, 0)");
      const first = await rotation();
      await expect.poll(rotation).not.toEqual(first);
      const second = await rotation();
      await expect.poll(rotation).not.toEqual(second);
    }
  } finally {
    release();
  }
  await expect(page).toHaveURL(/\/login$/);
  await expect(ring).toHaveCount(0);
});
