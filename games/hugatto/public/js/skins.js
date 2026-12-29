export const SKINS = [
  { id: 'hugo', label: 'Clássico' },
  { id: 'flamengo', label: 'Flamengo' },
  { id: 'frances', label: 'Francês' },
  { id: 'europeu', label: 'Europeu' },
  { id: 'arsenal', label: 'Arsenal' },
  { id: 'marista', label: 'Marista' },
  { id: 'mago', label: 'Mago' },
  { id: 'taxi', label: '99 Táxi' },
  { id: 'motorola', label: 'Motorola' },
  { id: 'mit', label: 'MIT' },
  { id: 'itau', label: 'Itaú' },
]

export const skinById = id => SKINS.find(skin => skin.id === id)
