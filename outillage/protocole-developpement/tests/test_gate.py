import copy
import importlib.util
import unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('gate', ROOT/'skills/developpement-github-cockpit/scripts/check-gate.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
class GateTests(unittest.TestCase):
    def fixture(self):
        date = '2026-10-03T12:00:00+02:00'
        proof = {'sourceSha':'a'*40,'artifactSha256':'b'*64,'evidence':'fixture:proof','observedAt':date}
        data = {'iterationId':'fixture-only','owner':'human-fixture','candidate':{'sourceSha':'a'*40,'artifactSha256':'b'*64},
                'blockers':[], 'checks':[dict(proof,kind=k,status='passed',target=('preprod' if k=='preproduction' else 'prod' if k=='production' else 'local')) for k in ['local','ci','documentation','preproduction','production']],
                'targets':{k:{'id':v,'ready':True,'isolated':k=='preproduction','empty':False,'evidence':'fixture:target','observedAt':date} for k,v in [('preproduction','preprod'),('production','prod')]},
                'approvals':[dict(proof,scope=s,status='approved',target=t,actor='human-fixture',source='user_chat') for s,t in [('preproduction','preprod'),('review','preprod'),('production','prod')]],
                'backups':[{'id':'fixture-backup','target':t,'status':'verified','restoreStatus':'passed','evidence':'fixture:restore','observedAt':date} for t in ['preprod','prod']],
                'rollback':dict(proof,status='tested',target='prod'),
                'github':{'repository':'example/fixture','prUrl':'fixture:pr','acceptedSourceSha':'a'*40,'acceptedArtifactSha256':'b'*64,'humanAcceptanceVerified':True,'evidence':'fixture:github','observedAt':date},
                'delivery':dict(proof,status='delivered',target='prod'),'nextIteration':['Étudier la suite.']}
        return data
    def assert_blocked(self, data, gate='production'):
        self.assertFalse(module.evaluate(data,gate)['declaredEvidenceConsistent'])
    def test_matching_proofs_allow_consistency_checks(self):
        for gate in ['preproduction','production','close']:
            self.assertTrue(module.evaluate(self.fixture(),gate)['declaredEvidenceConsistent'])
    def test_old_source_or_changed_artifact_invalidates_proofs(self):
        for field,size in [('sourceSha',40),('artifactSha256',64)]:
            data=self.fixture(); data['candidate'][field]='c'*size; self.assert_blocked(data)
    def test_green_ci_does_not_replace_real_preproduction(self):
        data=self.fixture(); data['checks']=[c for c in data['checks'] if c['kind']!='preproduction']; self.assert_blocked(data)
    def test_production_permission_is_separate(self):
        data=self.fixture(); data['approvals']=[a for a in data['approvals'] if a['scope']!='production']; self.assert_blocked(data)
    def test_wrong_environment_or_automated_approval_is_refused(self):
        for field,value in [('target','another-production'),('source','automation'),('actor','')]:
            data=self.fixture(); data['approvals'][2][field]=value; self.assert_blocked(data)
    def test_failed_restore_or_wrong_backup_target_blocks(self):
        for field,value in [('restoreStatus','failed'),('target','another-production')]:
            data=self.fixture(); data['backups'][1][field]=value; self.assert_blocked(data)
    def test_empty_isolated_preproduction_needs_evidence(self):
        data=self.fixture(); data['backups']=[]; data['targets']['preproduction']['empty']=True
        self.assertTrue(module.evaluate(data,'preproduction')['declaredEvidenceConsistent'])
        data['targets']['preproduction']['evidence']=None; self.assert_blocked(data,'preproduction')
    def test_wrong_rollback_and_unverified_github_are_refused(self):
        data=self.fixture(); data['rollback']['artifactSha256']='c'*64; self.assert_blocked(data)
        data=self.fixture(); data['github']['humanAcceptanceVerified']=False; self.assert_blocked(data)
    def test_delivery_is_not_a_successful_workflow_start(self):
        data=self.fixture(); data['delivery']['status']='started'; self.assert_blocked(data,'close')
    def test_production_checks_and_next_iteration_required(self):
        data=self.fixture(); data['checks']=[c for c in data['checks'] if c['kind']!='production']; self.assert_blocked(data,'close')
        data=self.fixture(); data['nextIteration']=[]; self.assert_blocked(data,'close')
    def test_unresolved_blockers_or_undated_proofs_refuse_progress(self):
        data=self.fixture(); data['blockers']=['Accès manquant']; self.assert_blocked(data)
        data=self.fixture(); data['checks'][0]['observedAt']=None; self.assert_blocked(data)
    def test_nested_state_read_does_not_modify_decisions(self):
        raw={'developmentWorkflow':self.fixture(),'decisions':[{'id':'historical-human-approval'}]}
        before=copy.deepcopy(raw)
        self.assertTrue(module.evaluate(raw,'production')['declaredEvidenceConsistent'])
        self.assertEqual(raw,before)
    def test_latest_failure_for_the_same_candidate_wins(self):
        data = self.avereo()
        failed = dict(data['checks'][-2], status='failed', observedAt='2026-10-04T08:00:00Z')
        data['checks'].insert(0, failed)
        self.assert_blocked(data, 'production')

    def test_empty_names_and_duplicates_do_not_count_as_an_inventory(self):
        for entries in [[''], ['rapport/light', 'rapport/light']]:
            data = self.avereo()
            data['avereoEntries'] = entries
            self.assert_blocked(data)

    def avereo(self):
        data = self.fixture()
        data['github']['repository'] = 'jpdandin44/AVEREO'
        data['avereoEntries'] = ['rapport/full', 'rapport/light']
        for entry in data['avereoEntries']:
            for env, target in [('local', 'local'), ('preproduction', 'preprod'), ('production', 'prod')]:
                data['checks'].append(dict(data['checks'][0], kind='avereo-ui', entry=entry,
                                           environment=env, target=target,
                                           results={key: 'passed' for key in module.UI_CONTROLS}))
        return data

    def test_avereo_inventory_is_required_even_without_an_explicit_project_name(self):
        data = self.fixture()
        data['github']['repository'] = 'jpdandin44/AVEREO'
        self.assert_blocked(data, 'preproduction')
        data['avereoEntries'] = []
        self.assert_blocked(data)
        data['noInterfaceReason'] = 'Maintenance du calcul sans interface'
        self.assertTrue(module.evaluate(data, 'production')['declaredEvidenceConsistent'])

    def test_each_avereo_entry_needs_evidence_for_the_current_stage(self):
        for gate, index in [('preproduction', -3), ('production', -2), ('close', -1)]:
            data = self.avereo()
            self.assertTrue(module.evaluate(data, gate)['declaredEvidenceConsistent'])
            data['checks'].pop(index)
            self.assert_blocked(data, gate)
        data = self.avereo()
        data['checks'] = data['checks'][:-1]
        self.assertTrue(module.evaluate(data, 'production')['declaredEvidenceConsistent'])

    def test_missing_legal_checks_and_stale_or_wrong_target_are_rejected(self):
        for key in ('account', 'logout', 'legal', 'privacy', 'terms', 'rights', 'revocation', 'data', 'desktop', 'mobile'):
            data = self.avereo()
            del data['checks'][-2]['results'][key]
            self.assert_blocked(data)
        for key in ('sourceSha', 'artifactSha256', 'evidence', 'observedAt', 'target', 'environment'):
            data = self.avereo()
            data['checks'][-2][key] = None
            self.assert_blocked(data)

    def test_offline_exception_must_be_explained_and_cannot_hide_a_failed_control(self):
        data = self.avereo()
        check = data['checks'][-2]
        check['results']['logout'] = 'not_applicable'
        self.assert_blocked(data)
        check['reasons'] = {'logout': 'Fichier autonome sans session'}
        self.assertTrue(module.evaluate(data, 'production')['declaredEvidenceConsistent'])
        check['results']['logout'] = 'failed'
        self.assert_blocked(data)

    def test_a_different_avereo_repository_is_covered_and_other_projects_keep_their_rules(self):
        data = self.fixture()
        data['project'] = 'AVEREO Vision'
        self.assert_blocked(data)
        data['project'] = 'Un autre produit'
        wrapper = {'project': 'AVEREO', 'developmentWorkflow': data}
        self.assert_blocked(wrapper)
        self.assertTrue(module.evaluate(data, 'production')['declaredEvidenceConsistent'])
if __name__=='__main__': unittest.main()
