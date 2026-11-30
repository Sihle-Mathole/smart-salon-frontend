import { forwardRef, useId, useState, type InputHTMLAttributes } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>>(({ id, disabled, ...props }, ref) => {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const [visible, setVisible] = useState(false)
  return <div className="password-input">
    <input {...props} id={inputId} ref={ref} disabled={disabled} type={visible ? 'text' : 'password'}/>
    <button type="button" className="password-visibility" aria-label={visible ? 'Hide password' : 'Show password'} aria-controls={inputId} disabled={disabled} onClick={() => setVisible(value => !value)}>
      {visible ? <EyeOff size={19} aria-hidden="true"/> : <Eye size={19} aria-hidden="true"/>}
    </button>
  </div>
})
PasswordInput.displayName = 'PasswordInput'
