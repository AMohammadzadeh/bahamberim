import json
from django.contrib.auth import get_user_model
from apps.organizations_ext.models import Organization, OrganizationUser
from apps.projects.models import Project
from apps.api_tokens.models import APIToken
u=get_user_model().objects.create_user(email='fixture@example.invalid',password='local-fixture-only')
o=Organization.objects.create(name='Release fixture',slug='release-fixture')
OrganizationUser.objects.create(organization=o,user=u,role=0)
p=Project.objects.create(name='Release fixture',slug='release-fixture',organization=o,scrub_config={'enabled':True,'sensitive_keys':['ip_address'],'scrub_emails':True})
t=APIToken.objects.create(user=u,label='readback fixture')
t.add_permissions(['project:read','event:read','org:read'])
open('/tmp/release115-access.json','w').write(json.dumps({'token':t.token,'dsn':p.projectkey_set.first().get_dsn(),'projectId':str(p.id)}))
