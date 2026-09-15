import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { transacao, importacao } from '@/lib/db/schema'
import { parseNubankConta } from '@/lib/importadores/nubank-conta'

export async function POST(req: Request) {
  const form = await req.formData()
  const arquivo = form.get('arquivo')
  const contaId = form.get('contaId')

  if (!(arquivo instanceof File) || typeof contaId !== 'string') {
    return Response.json({ error: 'arquivo e contaId são obrigatórios' }, { status: 400 })
  }

  const texto = await arquivo.text()
  const linhas = parseNubankConta(texto)

  // Dedup pelo identificador que o próprio banco já garante ser estável (RN-032
  // adaptada: sem Pluggy, o "identificador externo" do CSV faz esse papel).
  const existentes = await db
    .select({ id: transacao.identificadorExterno })
    .from(transacao)
    .where(eq(transacao.contaId, contaId))
  const jaImportados = new Set(existentes.map((e) => e.id))

  const novas = linhas.filter((l) => !jaImportados.has(l.identificadorExterno))
  const importacaoId = randomUUID()
  const agora = new Date()

  await db.insert(importacao).values({
    id: importacaoId,
    contaId,
    nomeArquivo: arquivo.name,
    linhasNovas: novas.length,
    linhasDuplicadas: linhas.length - novas.length,
    importadaEm: agora,
  })

  if (novas.length > 0) {
    await db.insert(transacao).values(
      novas.map((l) => ({
        id: randomUUID(),
        contaId,
        importacaoId,
        identificadorExterno: l.identificadorExterno,
        data: l.data,
        valorCentavos: l.valorCentavos,
        descricaoOriginal: l.descricaoOriginal,
        payloadBruto: JSON.stringify(l.payloadBruto),
        criadaEm: agora,
      }))
    )
  }

  return Response.json({
    ok: true,
    linhasNoArquivo: linhas.length,
    novas: novas.length,
    duplicadas: linhas.length - novas.length,
  })
}
