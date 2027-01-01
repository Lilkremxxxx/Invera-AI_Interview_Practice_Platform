import { createContext, useContext, useEffect, useState } from "react"

type Theme = "dark" | "light" | "system"

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  storageKey?: string
  isAuthenticated?: boolean
}

type ThemeProviderState = {
  theme: Theme
  setTheme: (theme: Theme) => void
  isAuthenticated: boolean
}

const initialState: ThemeProviderState = {
  theme: "light",
  setTheme: () => null,
  isAuthenticated: false,
}

const ThemeProviderContext = createContext<ThemeProviderState>(initialState)

export function ThemeProvider({
  children,
  defaultTheme = "light",
  storageKey = "vite-ui-theme",
  isAuthenticated = false,
  ...props
}: ThemeProviderProps) {
  // Read for guests too: whether someone is signed in is often known only after the first render.
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem(storageKey) as Theme | null) || defaultTheme)

  useEffect(() => {
    const root = window.document.documentElement

    root.classList.remove("light", "dark")

    // Only allow theme switching for authenticated users
    if (!isAuthenticated) {
      root.classList.add("light")
      return
    }

    if (theme === "system") {
      const systemTheme = window.matchMedia("(prefers-color-scheme: dark)")
        .matches
        ? "dark"
        : "light"

      root.classList.add(systemTheme)
      return
    }

    root.classList.add(theme)
  }, [theme, isAuthenticated])

  const value = {
    theme: isAuthenticated ? theme : "light",
    setTheme: (theme: Theme) => {
      // Only allow theme changes for authenticated users
      if (!isAuthenticated) {
        console.warn("Theme switching is only available for authenticated users")
        return
      }
      
      localStorage.setItem(storageKey, theme)
      setTheme(theme)
    },
    isAuthenticated,
  }

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  )
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext)

  if (context === undefined)
    throw new Error("useTheme must be used within a ThemeProvider")

  return context
}
