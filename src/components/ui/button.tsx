import { Button as BaseButton } from '@base-ui/react/button'
import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { buttonVariants } from './button-variants'

type ButtonProps = Omit<ComponentProps<typeof BaseButton>, 'className'> &
  VariantProps<typeof buttonVariants>

export function Button({ variant, ...props }: ButtonProps) {
  return <BaseButton className={buttonVariants({ variant })} {...props} />
}
