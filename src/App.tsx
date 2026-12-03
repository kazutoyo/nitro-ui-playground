import { Platform } from 'nitro-ui-core'
import { Appearance } from 'nitro-ui-renderer'
import { createBottomTabNavigator, createStackNavigator, NavigationContainer } from 'nitro-ui-navigation'
import exploreIcon from './assets/icons/explore.svg'
import homeIcon from './assets/icons/home.svg'
import { BreakoutDemo } from './demos/Breakout'
import { LayoutBenchDemo } from './demos/LayoutBench'
import { NativeAnimationDemo } from './demos/NativeAnimation'
import { NativeListDemo } from './demos/NativeList'
import { SyncLayoutDemo } from './demos/SyncLayout'

type Tabs = { Layout: undefined; Animation: undefined; List: undefined; Bench: undefined; Breakout: undefined }
const Tab = createBottomTabNavigator<Tabs>()
const Stack = createStackNavigator<{ Screen: undefined }>()

// A stack per tab gives each screen a navigation bar title
function stack(title: string, component: () => React.ReactNode) {
  return function TabStack() {
    return (
      <Stack.Navigator>
        <Stack.Screen name="Screen" component={component} options={{ title }} />
      </Stack.Navigator>
    )
  }
}

const LayoutStack = stack('Sync Layout', SyncLayoutDemo)
const AnimationStack = stack('Native Animation', NativeAnimationDemo)
const ListStack = stack('Native List · 10k rows', NativeListDemo)
const BenchStack = stack('Layout Benchmark', LayoutBenchDemo)
const BreakoutStack = stack('Breakout Stress Test', BreakoutDemo)

// The app uses one dark theme, so force the dark interface for the native bars too
Appearance.setColorScheme('dark')

export function App() {
  return (
    <NavigationContainer>
      <Tab.Navigator>
        <Tab.Screen name="Layout" component={LayoutStack} options={{ title: 'Layout', tabBarIcon: Platform.select({ ios: { sfSymbol: 'square.resize' }, android: homeIcon }) }} />
        <Tab.Screen name="Animation" component={AnimationStack} options={{ title: 'Animation', tabBarIcon: Platform.select({ ios: { sfSymbol: 'hand.draw' }, android: exploreIcon }) }} />
        <Tab.Screen name="List" component={ListStack} options={{ title: 'List', tabBarIcon: Platform.select({ ios: { sfSymbol: 'list.bullet' }, android: homeIcon }) }} />
        <Tab.Screen name="Bench" component={BenchStack} options={{ title: 'Bench', tabBarIcon: Platform.select({ ios: { sfSymbol: 'speedometer' }, android: exploreIcon }) }} />
        <Tab.Screen name="Breakout" component={BreakoutStack} options={{ title: 'Breakout', tabBarIcon: Platform.select({ ios: { sfSymbol: 'gamecontroller' }, android: homeIcon }) }} />
      </Tab.Navigator>
    </NavigationContainer>
  )
}
