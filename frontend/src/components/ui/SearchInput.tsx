import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Field } from './Field'

interface SearchInputProps {
  label: string
  placeholder?: string
  value: string
  onChange: (value: string) => void
  /** Chỉ cho nhập chữ số (dùng cho ID). */
  numeric?: boolean
}

/** Ô tìm kiếm có debounce 350 ms, đồng bộ lại khi giá trị bên ngoài đổi (Back/Forward). */
export function SearchInput({ label, placeholder, value, onChange, numeric }: SearchInputProps) {
  const [text, setText] = useState(value)
  const emitted = useRef(value)
  const onEmit = useEffectEvent(onChange)

  useEffect(() => {
    if (value !== emitted.current) {
      emitted.current = value
      setText(value)
    }
  }, [value])

  useEffect(() => {
    const next = text.trim()
    if (next === emitted.current) return
    const timer = setTimeout(() => {
      emitted.current = next
      onEmit(next)
    }, 350)
    return () => clearTimeout(timer)
  }, [text])

  return (
    <Field
      type="search"
      label={label}
      placeholder={placeholder}
      value={text}
      maxLength={numeric ? 15 : 255}
      inputMode={numeric ? 'numeric' : undefined}
      autoComplete="off"
      spellCheck={false}
      onChange={(event) =>
        setText(numeric ? event.target.value.replace(/\D|^0+/g, '') : event.target.value)
      }
    />
  )
}
