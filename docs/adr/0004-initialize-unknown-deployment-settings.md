# Establish the first deployment baseline through an authorized configuration change

Liara omits optional settings from its release APIs, and real staging acceptance
proved that omitting startup arguments resets them. Historical manual releases
therefore cannot be adopted from API defaults or a local liara.json: the first
command-managed production release requires a complete declared configuration,
explicitly authorized for the inspected current release, frozen main and operation.
This deliberately establishes settings rather than claiming unknown settings were
preserved; subsequent releases use the privately captured accepted request.

Production rollout authority and confirmation of the resulting exact release are
separate acknowledgements of the owner's existing instructions. Preparing a plan
does not authorize upload, verification probes or recording. The command captures
the accepted baseline privately and writes release records bound to immutable
deploy-vN tags, keeping
ordinary deployment closeout out of documentation PRs.
