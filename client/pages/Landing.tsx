import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { PLAN } from "@shared/plans";
import { ApiError, api } from "@/lib/api";
import { loadConfig, type PublicConfig } from "@/lib/config";
import { usePageTitle } from "@/lib/title";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const AUDIENCES = [
  { title: "Corretor autônomo", text: "Sua carteira, os clientes e o que cada um curtiu — sem depender de portal." },
  { title: "Imobiliária pequena", text: "Uma conta da casa e o acesso de cada cliente, com os dados separados." },
  { title: "Leilão da Caixa", text: "Importe a lista oficial, filtre modalidade e preço, e acompanhe o que interessa." },
];

export default function Landing() {
  usePageTitle("Melhor Casa");
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    loadConfig().then(setConfig).catch(() => setConfig(null));
  }, []);

  async function onDemo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    try {
      await api("/api/leads", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          message: form.get("message"),
          website: form.get("website"),
        }),
      });
      setSent(true);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Não foi possível enviar");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="min-h-screen bg-casa-paper text-casa-ink">
      <SiteHeader />
      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-[1.3fr_0.7fr] md:items-end">
        <div>
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.16em] text-casa-clay">Belo Horizonte · para o Brasil</p>
          <h1 className="font-serif text-5xl leading-tight md:text-6xl">A carteira do corretor, pronta para cada cliente.</h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            O Melhor Casa guarda os imóveis que você cadastra ou importa, cruza com o perfil de cada cliente e aponta o match. A lista da Caixa entra pelo arquivo oficial — o produto não varre portal de anúncio.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to="/cadastrar">Começar {PLAN.trialDays} dias grátis</Link></Button>
            <Button asChild size="lg" variant="outline" className="border-casa-clay text-casa-clay hover:bg-casa-clay hover:text-white">
              <a href="#demonstracao">Peça uma demonstração</a>
            </Button>
          </div>
        </div>
        <aside className="rounded-3xl bg-casa-forest p-6 text-casa-paper">
          <p className="text-sm uppercase tracking-wide text-white/70">Plano {PLAN.name}</p>
          <p className="mt-2 font-serif text-5xl">{PLAN.priceLabel}<span className="text-2xl">/{PLAN.period}</span></p>
          <p className="mt-3 text-sm text-white/80">{PLAN.summary}</p>
          <Button asChild className="mt-6 bg-white text-casa-forest hover:bg-casa-sand" variant="secondary">
            <Link to="/precos">Ver o que está incluso</Link>
          </Button>
        </aside>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-14 md:grid-cols-3">
        {AUDIENCES.map((item) => (
          <article key={item.title} className="rounded-2xl border border-casa-sand bg-white p-5">
            <h2 className="font-serif text-2xl">{item.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{item.text}</p>
          </article>
        ))}
      </section>

      <section className="bg-white py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="font-serif text-3xl">O que continua útil — sem o robô</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {PLAN.features.map((feature) => (
              <p key={feature} className="rounded-xl bg-casa-paper px-4 py-3 text-sm">{feature}</p>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="font-serif text-3xl">Como se usa</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ["1", "Monte a carteira", "Cadastre o imóvel ou importe CSV/Excel. Cada conta só vê a própria carteira."],
            ["2", "Descreva o cliente", "Orçamento, quartos, bairros. O alerta avisa quando entra algo no perfil."],
            ["3", "Rode o Modo Match", "Imóvel em destaque que o cliente curte vira match. O resto fica em curtidas ou rejeitadas."],
          ].map(([step, title, text]) => (
            <li key={step} className="rounded-2xl border border-casa-sand p-5">
              <span className="font-serif text-3xl text-casa-clay">{step}</span>
              <h3 className="mt-2 font-serif text-xl">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="demonstracao" className="bg-casa-sand/60 py-14">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 md:grid-cols-2">
          <div>
            <h2 className="font-serif text-3xl">Peça uma demonstração</h2>
            <p className="mt-3 text-muted-foreground">
              Conta o tamanho da carteira e se o foco é venda, locação ou leilão. O pedido fica registrado para o Melhor Casa retornar. O teste de {PLAN.trialDays} dias também pode começar agora, sem cartão.
            </p>
            {config?.checkoutUrl && (
              <p className="mt-4 text-sm">
                Já quer assinar? <a className="underline" href={config.checkoutUrl}>Pagar {PLAN.priceLabel}/{PLAN.period} na Hotmart</a>. Use o mesmo e-mail do cadastro.
              </p>
            )}
          </div>
          {sent ? (
            <p className="rounded-2xl bg-white p-6">Pedido recebido. Vamos responder no e-mail informado.</p>
          ) : (
            <form onSubmit={onDemo} className="space-y-3 rounded-2xl bg-white p-6">
              <Input name="name" required placeholder="Nome" aria-label="Nome" />
              <Input name="email" type="email" required placeholder="E-mail" aria-label="E-mail" />
              <Input name="phone" placeholder="Telefone (opcional)" aria-label="Telefone" />
              <Textarea name="message" placeholder="O que você quer ver na demonstração?" aria-label="Mensagem" />
              <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
              <Button type="submit" disabled={pending} className="w-full bg-casa-clay text-white hover:bg-casa-clay/90">
                {pending ? "Enviando…" : "Peça uma demonstração"}
              </Button>
            </form>
          )}
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
