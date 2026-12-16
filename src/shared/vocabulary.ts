export const resources = ['alunos', 'cursos', 'turmas', 'matriculas'] as const
export type Resource = (typeof resources)[number]
export const names = { alunos: 'Alunos', cursos: 'Cursos', turmas: 'Turmas', matriculas: 'Matrículas' }
export const modes = ['Presencial', 'Online', 'Híbrido'] as const
export const shifts = ['Manhã', 'Tarde', 'Noite', 'Integral'] as const
export const statuses = ['Ativa', 'Trancada', 'Concluída'] as const
