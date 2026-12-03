import { useState } from 'react'
import { createListDataSource, List, Text, View, type ListItem, type ListRenderers } from 'nitro-ui-renderer'
import { theme, vivid } from '../ui'

type Rows = {
  header: string
  row: { title: string; subtitle: string; hue: number }
}

const COUNT = 10_000

let bound = 0

function Row({ index, data }: { index: number; data: Rows['row'] }) {
  bound++
  return (
    <View layout={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 }}>
      <View layout={{ width: 40, height: 40, justifyContent: 'center' }}
        style={{ background: vivid[data.hue % vivid.length], cornerRadius: 12 }}>
        <Text color={0x09090bff} textAlign="center" fontWeight="bold">{String(index % 100)}</Text>
      </View>
      <View layout={{ flex: 1, gap: 2 }}>
        <Text color={theme.text} fontWeight="semibold">{data.title}</Text>
        <Text color={theme.secondary} fontSize={13}>{data.subtitle}</Text>
      </View>
      <View layout={{ paddingHorizontal: 8, paddingVertical: 3 }} style={{ background: theme.accentSoft, cornerRadius: 8 }}>
        <Text color={0xc4b5fdff} fontSize={12} fontWeight="semibold">{`bind #${bound}`}</Text>
      </View>
    </View>
  )
}

const renderers: ListRenderers<Rows> = {
  header: ({ item }) => (
    <View layout={{ paddingHorizontal: 16, paddingVertical: 8 }} style={{ background: theme.surface }}>
      <Text fontSize={12} fontWeight="bold" color={theme.secondary}>{item.data}</Text>
    </View>
  ),
  row: ({ item, index }) => <Row index={index} data={item.data} />,
}

function createRows() {
  const source = createListDataSource<Rows>({
    isContentEqualByType: {
      header: (a, b) => a.data === b.data,
      row: (a, b) => a.data.title === b.data.title,
    },
  })
  const items: ListItem<Rows>[] = []
  for (let i = 0; i < COUNT; i++) {
    if (i % 100 === 0) items.push({ type: 'header', key: `h${i}`, data: `ROWS ${i + 1}–${i + 100}` })
    items.push({ type: 'row', key: `r${i}`, data: { title: `Row ${i + 1}`, subtitle: 'Recycled UICollectionView / RecyclerView cell', hue: i } })
  }
  source.replaceData(items)
  return source
}

/** A 10,000-row List. React renders each recycled cell on demand, so bind # keeps growing. */
export function NativeListDemo() {
  const [rows] = useState(createRows)
  return (
    <View layout={{ flex: 1 }} style={{ background: theme.background }}>
      <List dataSource={rows} renderers={renderers} estimatedItemSize={60} layout={{ flex: 1 }} />
    </View>
  )
}
