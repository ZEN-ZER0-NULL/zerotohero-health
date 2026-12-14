<script lang="ts">
  import type { OnboardingStepProps } from '../../../../src/lib/registry'
  let { onvalidate }: OnboardingStepProps = $props()
  onvalidate(() => true)
</script>

<p>Testschritt</p>
