import { pathToFileURL } from 'node:url'
import { settings, apiPath } from '../src/shared/config.js'
import type { Resource, Input, Entity, Catalog } from '../src/shared/contracts.js'

export async function seed(base: string) {
  const auth: Record<string, string> = process.env.ADMIN_PASSWORD
    ? { authorization: 'Basic ' + Buffer.from('admin:' + process.env.ADMIN_PASSWORD).toString('base64') }
    : {}
  const current = await fetch(base + '/api/v1/painel', { headers: auth })
  if (!current.ok) throw Error('Não foi possível ler o painel. Verifique a URL e a autenticação.')
  const data = (await current.json()) as Catalog
  if (Object.values(data).some((rows) => rows.length)) {
    console.log('Há dados cadastrados. Carga de exemplo ignorada.')
    return
  }
  async function add<R extends Resource>(resource: R, input: Input<R>) {
    const res = await fetch(base + apiPath(resource), {
      method: 'POST',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify(input),
    })
    if (!res.ok) throw Error('Erro ao popular ' + resource + ' ' + (await res.text()))
    return (await res.json()) as Entity<R>
  }
  const people = [
    'Camila Torres',
    'Bruno Oliveira',
    'Alice Duarte',
    'Thiago Costa',
    'Lívia Pereira',
    'Lucas Machado',
    'Mariana Lopes',
    'Rafael Moreira',
    'Letícia Nunes',
    'Leonardo Prado',
    'Amanda Dias',
    'Bernardo Ramos',
    'Felipe Lima',
    'Giovana Souza',
    'André Martins',
    'Daniel Ribeiro',
    'Emília Rocha',
    'José Cardoso',
    'Luana Santana',
    'Davi Farias',
    'Julia Campos',
    'Enzo Garcia',
    'Laura Barros',
    'Antônio Reis',
    'Ana Silva',
    'Eduardo Monteiro',
    'Matheus Vidal',
    'Sara Rodrigues',
    'Isabela Almeida',
    'Gabriel Pinto',
    'Sofia Castro',
    'Miguel Pires',
    'João Vieira',
    'Vanessa Freire',
    'Pedro Carvalho',
    'Rodrigo Mota',
    'Murilo Gomes',
    'Bianca Vieira',
    'Beatriz Costa',
    'Iara Alves',
    'Carlos Mendes',
    'Carolina Barbosa',
    'Diego Pinto',
    'Bruna Melo',
    'Renato Borges',
    'Gabriela Moura',
    'Ana Beatriz Reis',
    'Caio Santos',
    'Clara Ferreira',
    'Nicolas Santos',
    'Júlia Soares',
    'Daniela Silva',
    'Gabriel Melo',
    'Guilherme Tavares',
    'Joana Matos',
    'Vinícius Paiva',
    'Raquel Santos',
    'Nathalia Ribeiro',
    'Victor Dias',
    'Paula Ferreira',
    'Henrique Martins',
    'Maria Luiza Rocha',
    'Arthur Nunes',
    'Isadora Lima',
  ]
  const students = []
  for (const [i, nome] of people.entries()) {
    students.push(
      await add('alunos', { nome, ra: 'RM' + (10421 + i), email: 'aluno' + (i + 1) + '@example.org' }),
    )
  }
  const courses = [],
    classes = []
  const now = new Date()
  const semester = now.getFullYear() + (now.getMonth() < 6 ? '.1' : '.2')
  for (const [nome, cargaHoraria, modalidade] of [
    ['Engenharia de Software', 360, 'Híbrido'],
    ['Data Science', 420, 'Online'],
    ['UX Design', 240, 'Presencial'],
    ['Cloud Computing', 320, 'Online'],
    ['Cibersegurança', 400, 'Híbrido'],
  ] as const)
    courses.push(await add('cursos', { nome, cargaHoraria, modalidade }))
  for (const [codigo, index, turno, vagas] of [
    ['ES-01', 0, 'Manhã', 16],
    ['DS-01', 1, 'Noite', 20],
    ['UX-01', 2, 'Tarde', 18],
    ['CC-01', 3, 'Noite', 18],
    ['CS-01', 4, 'Tarde', 16],
    ['ES-02', 0, 'Noite', 16],
    ['DS-02', 1, 'Manhã', 14],
    ['UX-02', 2, 'Manhã', 18],
  ] as const)
    classes.push(
      await add('turmas', { codigo, cursoId: courses[index]!.id, turno, vagas, semestre: semester }),
    )
  let count = 0
  for (const [month, total] of [6, 13, 9, 18, 14, 24].entries()) {
    const period = new Date(now.getFullYear(), now.getMonth() - 5 + month, 1)
    const last = month === 5 ? now.getDate() : 26
    for (let i = 0; i < total; i++) {
      const date = [
        period.getFullYear(),
        String(period.getMonth() + 1).padStart(2, '0'),
        String(Math.ceil(((i + 1) * last) / total)).padStart(2, '0'),
      ].join('-')
      const student = students[count % people.length]!
      const turma = classes[(count + Math.floor(count / people.length) * 3) % classes.length]!
      const situacao =
        count % 7 === 0 ? 'Trancada' : count % 5 === 0 || count % 11 === 0 ? 'Concluída' : 'Ativa'
      await add('matriculas', { alunoId: student.id, turmaId: turma.id, situacao, data: date })
      count++
    }
  }
  console.log('Exemplos cadastrados pela API.')
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await seed(settings().address('gateway'))
