import * as React from "react"

type ThemeProviderProps = {
  children: React.ReactNode
}

// Dark mode is disabled: the app always renders in light mode, regardless of
// OS preference or any theme previously saved in localStorage.
export function ThemeProvider({ children }: ThemeProviderProps) {
  React.useLayoutEffect(() => {
    const root = document.documentElement
    root.classList.remove("dark")
    root.classList.add("light")
  }, [])

  return <>{children}</>
}
