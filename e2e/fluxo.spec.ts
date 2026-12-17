import { expect, test } from "@playwright/test";
import { mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import * as XLSX from "xlsx";

test("cadastro pendente, liberação e ferramenta inteira", async ({ page, request }, testInfo) => {
  const project = testInfo.project.name;
  const stamp = `${project}-${Date.now()}`;
  const name = `Corretor ${project}`;
  const email = `e2e.${stamp}@example.com`;
  const shot = async (label: string) => {
    await page.screenshot({ path: `/opt/cursor/artifacts/e2e-${project}-${label}.png`, fullPage: true });
  };

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "A carteira do corretor, pronta para cada cliente." })).toBeVisible();
  const demo = page.getByRole("link", { name: "Peça uma demonstração" }).first();
  await expect(demo).toHaveAttribute("href", /wa\.me\/5531988131611/);
  await shot("home");

  await page.goto("/precos");
  await expect(page.getByText("R$ 79").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Peça uma demonstração" }).first()).toHaveAttribute("href", /wa\.me\/5531988131611/);

  await page.goto("/cadastrar");
  await page.getByRole("textbox", { name: "Seu nome" }).fill(name);
  await page.getByRole("textbox", { name: "E-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Senha" }).fill("senha-segura");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByRole("heading", { name: "Peça a liberação no WhatsApp" })).toBeVisible();
  const accessLink = page.getByRole("link", { name: "Pedir acesso no WhatsApp" });
  const href = await accessLink.getAttribute("href");
  expect(href).toContain("https://wa.me/5531988131611?text=");
  const message = decodeURIComponent(String(href).split("text=")[1]);
  expect(message).toBe(`Olá, Luan! Quero acesso ao MelhorCasa. Meu cadastro: ${name} - ${email}`);
  await page.goto("/app");
  await expect(page).toHaveURL(/\/acesso$/);
  await expect(page.getByRole("button", { name: "Novo imóvel" })).toHaveCount(0);
  await shot("acesso");

  await page.getByRole("button", { name: "Sair" }).click();
  await page.goto("/entrar");
  await page.getByRole("textbox", { name: "E-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Senha" }).fill("senha-segura");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Peça a liberação no WhatsApp" })).toBeVisible();

  await page.getByRole("button", { name: "Sair" }).click();
  await page.goto("/entrar");
  await page.getByRole("button", { name: "Entrar como Helena" }).click();
  await expect(page.getByRole("heading", { name: "Carteira" })).toBeVisible();
  await page.getByRole("link", { name: "Acessos" }).click();
  await expect(page.getByText(email)).toBeVisible();
  const card = page.locator("li", { hasText: email });
  await card.getByRole("button", { name: "Teste de 14 dias" }).click();
  await expect(card.getByText(/Teste até/)).toBeVisible();
  await shot("admin-liberou");

  await page.getByRole("button", { name: "Sair" }).click();
  await page.goto("/entrar");
  await page.getByRole("textbox", { name: "E-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Senha" }).fill("senha-segura");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Carteira" })).toBeVisible();

  await page.getByRole("button", { name: "Novo imóvel" }).click();
  await page.getByRole("textbox", { name: "Nome do imóvel" }).fill(`Apartamento ${stamp}`);
  await page.getByRole("textbox", { name: "Valor" }).fill("420000");
  await page.getByRole("textbox", { name: "Quartos" }).fill("2");
  await page.getByRole("textbox", { name: "Bairro" }).fill("Savassi");
  await page.getByRole("checkbox", { name: /Em destaque/ }).check();
  await page.getByRole("button", { name: "Cadastrar" }).click();
  await expect(page.getByText(`Apartamento ${stamp}`).locator("visible=true")).toBeVisible();
  await shot("carteira");

  const dir = mkdtempSync(path.join(tmpdir(), "melhor-casa-"));
  const csvPath = path.join(dir, "carteira.csv");
  writeFileSync(csvPath, "Nome;Valor;Quartos;Bairro;Cidade;UF;Tipo\nCasa do CSV;510000;3;Horto;Belo Horizonte;MG;Casa\n", "utf8");
  await page.locator("label", { hasText: "Importar planilha" }).locator("input").setInputFiles(csvPath);
  await expect(page.getByText("Casa do CSV").locator("visible=true")).toBeVisible();

  const xlsxPath = path.join(dir, "carteira.xlsx");
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([{ Nome: "Loft do Excel", Valor: 390000, Quartos: 1, Bairro: "Lourdes", Cidade: "Belo Horizonte", UF: "MG" }]), "Carteira");
  XLSX.writeFile(book, xlsxPath);
  await page.locator("label", { hasText: "Importar planilha" }).locator("input").setInputFiles(xlsxPath);
  await expect(page.getByText("Loft do Excel").locator("visible=true")).toBeVisible();

  await page.getByRole("link", { name: "Clientes" }).click();
  await page.getByRole("textbox", { name: "Nome do cliente" }).fill("Marina Teste");
  await page.getByRole("textbox", { name: "E-mail do cliente" }).fill(`marina.${stamp}@example.com`);
  await page.getByRole("textbox", { name: "Senha do cliente" }).fill("marina123");
  await page.getByRole("textbox", { name: "Orçamento" }).fill("600000");
  await page.getByRole("textbox", { name: "Quartos" }).fill("2");
  await page.getByRole("textbox", { name: "Cidades" }).fill("Belo Horizonte");
  await page.getByRole("button", { name: "Adicionar cliente" }).click();
  await expect(page.getByText("Marina Teste")).toBeVisible();

  await page.getByRole("link", { name: "Modo Match" }).click();
  await page.getByRole("combobox", { name: "Cliente", exact: true }).selectOption({ label: "Marina Teste" });
  for (let i = 0; i < 8; i++) {
    const title = await page.getByRole("heading", { level: 2 }).first().textContent();
    if (title?.includes(`Apartamento ${stamp}`)) break;
    await page.getByRole("button", { name: "Rejeitar" }).click();
  }
  await page.getByRole("button", { name: "Curtir" }).click();
  await expect(page.locator("section", { has: page.getByRole("heading", { name: "Matches" }) }).getByText(`Apartamento ${stamp}`)).toBeVisible();
  await shot("match");

  await page.getByRole("link", { name: "Ranking" }).click();
  await expect(page.getByRole("heading", { name: "Ranking" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: `Apartamento ${stamp}` })).toBeVisible();

  await page.getByRole("link", { name: /Alertas/ }).click();
  await expect(page.getByText(new RegExp(`Apartamento ${stamp}`)).first()).toBeVisible();

  await page.getByRole("link", { name: "Carteira" }).click();
  await page.locator("article:visible, tr:visible").filter({ hasText: `Apartamento ${stamp}` }).getByRole("button", { name: "Curtir" }).evaluate((element) => {
    element.scrollIntoView({ block: "center", inline: "center" });
    (element as HTMLButtonElement).click();
  });
  await page.getByRole("link", { name: "Cofrinho" }).click();
  await expect(page.getByRole("heading", { name: "Cofrinho" })).toBeVisible();
  await expect(page.getByText(`Apartamento ${stamp}`, { exact: true }).locator("visible=true")).toBeVisible();
  await page.getByRole("textbox", { name: "Valor para guardar" }).fill("150");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("R$ 150,00").first()).toBeVisible();
  await shot("cofrinho");

  await page.getByRole("link", { name: "Carteira" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar Excel" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("carteira-melhor-casa.xlsx");

  const webhook = await request.post("/api/webhooks/hotmart", {
    headers: { "content-type": "application/json", "x-hotmart-hottok": "segredo-teste" },
    data: {
      id: `e2e-${stamp}`,
      event: "PURCHASE_APPROVED",
      data: { buyer: { email }, product: { name: "Melhor Casa" }, subscription: { subscriber: { code: "E2E" } } },
    },
  });
  expect(webhook.ok()).toBeTruthy();
  await page.getByRole("link", { name: "Conta" }).click();
  await expect(page.getByText("Assinatura ativa")).toBeVisible();
  await shot("conta");

  await page.getByRole("button", { name: /Sair/ }).click();
  await expect(page.getByRole("heading", { name: "A carteira do corretor, pronta para cada cliente." })).toBeVisible();
});
