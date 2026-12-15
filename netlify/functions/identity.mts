import type { UserValidateEvent } from '@netlify/functions'

export default {
  userValidate(event: UserValidateEvent) {
    if (event.user.userMetadata?.registration_source !== 'verified_mfa') {
      return event.deny()
    }
  },
}
