"""Regression tests for Queue validation: full profiles vs. sparse patches.

Run: python3 -m unittest discover -s tools/atlas -p 'test_check_validation.py' -v
"""
import unittest
import csv
import io
import json
import os
import tempfile
from unittest.mock import patch
import check
import auto_accept


L = {
    'language': ['English', 'Spanish'],
    'theme': ['Kinship'],
    'country code': ['USA', 'CAN'],
    'form': ['Documentary'],
    'length': ['Short'],
    'entity': ['Person', 'Collective', 'Collaborator (Non-Indigenous)'],
    'credit role': ['Director', 'Co-director'],
    'affiliation basis': ['Own words', 'Biography or programme'],
    'country basis': ['Catalogue or programme country'],
    'review status': ['Not yet verified'],
}


def maker(**updates):
    r = dict(
        filmmaker_id='M1', name='First Director', entity='Person',
        nation='Named Nation', source_1_url='https://example.org/bio',
        queue_action='lead', queue_status='new', _row=3,
    )
    r.update(updates)
    return r


def correction(**updates):
    r = dict(
        filmmaker_id='M1', queue_action='correct', queue_status='new',
        queue_target='FILM-1', proposed_by='ChatGPT',
        evidence_url='https://example.org/film', _row=4,
    )
    r.update(updates)
    return r


def published(**updates):
    r = maker(queue_action='', queue_status='', film_id='FILM-1')
    r.update(updates)
    return r


class AtlasQueueValidationTest(unittest.TestCase):
    def validate(self, rows, pub=None):
        with patch.object(check, 'lists_of', return_value=L):
            return check.check_queue(rows, None, pub if pub is not None else [published()])

    def test_sparse_film_correction_does_not_conflict_with_profile(self):
        errors, _ = self.validate([maker(), correction()])
        self.assertEqual(errors, [])

    def test_full_film_correction_does_not_replace_profile(self):
        errors, _ = self.validate([
            maker(),
            correction(name='Different spelling', nation='Different Nation'),
        ])
        self.assertEqual(errors, [])

    def test_full_maker_records_still_must_agree_exactly(self):
        errors, _ = self.validate([
            maker(), maker(_row=5, nation='Other Nation'),
        ])
        self.assertTrue(any('different nation' in e for e in errors), errors)

    def test_compatible_sparse_maker_corrections_do_not_conflict(self):
        errors, _ = self.validate([
            correction(_row=4, queue_target='M1', nation='New Nation'),
            correction(_row=5, queue_target='M1', source_1_quote='Own words'),
        ])
        self.assertEqual(errors, [])

    def test_conflicting_maker_corrections_are_flagged(self):
        errors, _ = self.validate([
            correction(_row=4, queue_target='M1', nation='Nation A'),
            correction(_row=5, queue_target='M1', nation='Nation B'),
        ])
        self.assertTrue(any('conflicting corrections to nation' in e for e in errors), errors)

    def test_invalid_csv_fragments_get_one_root_cause_error(self):
        errors, _ = self.validate([
            dict(_row=8, queue_action='FILM-OTHER', queue_status='2007'),
        ])
        self.assertEqual(len(errors), 1, errors)
        self.assertIn('malformed Queue action/status', errors[0])

    def test_codirected_credit_change_requires_explicit_maker_id(self):
        rows = [correction(filmmaker_id='', _row=8, credit='Co-director')]
        pub = [published(), published(filmmaker_id='M2', name='Second Director')]
        errors, _ = self.validate(rows, pub)
        self.assertEqual(len(errors), 1, errors)
        self.assertIn('co-directed film FILM-1', errors[0])
        self.assertIn('M1', errors[0])
        self.assertIn('M2', errors[0])

    def test_codirected_film_fact_needs_no_maker_id(self):
        # 13 Dec 2026: one correct row aimed at a film_id sets a film fact on every director's credit row
        rows = [correction(filmmaker_id='', _row=8, year='2020')]
        pub = [published(), published(filmmaker_id='M2', name='Second Director')]
        errors, _ = self.validate(rows, pub)
        self.assertEqual(errors, [])

    def test_codirector_specific_patches_pass(self):
        pub = [published(), published(filmmaker_id='M2', name='Second Director')]
        errors, _ = self.validate([
            correction(_row=4),
            correction(_row=5, filmmaker_id='M2'),
        ], pub)
        self.assertEqual(errors, [])

    def test_new_filmmaker_requires_people_source(self):
        row = maker(queue_action='add filmmaker', filmmaker_id='NEW-1',
                    source_1_url='', title='First Film', film_id='NEW-1-F1',
                    film_source='https://example.org/film')
        errors, _ = self.validate([row])
        self.assertTrue(any('has no source_1_url' in e for e in errors), errors)

    def test_unrelated_works_cannot_share_film_id(self):
        a = maker(_row=4, queue_action='add film', film_id='NEW-F1',
                  title='First Work', year='2024', film_source='https://example.org/first')
        b = maker(_row=5, queue_action='add film', filmmaker_id='M2',
                  film_id='NEW-F1', title='Second Work', year='2024',
                  film_source='https://example.org/second')
        errors, _ = self.validate([a, b])
        self.assertTrue(any('row 4' in e and 'conflicts' in e for e in errors), errors)
        self.assertTrue(any('row 5' in e and 'different titles' in e for e in errors), errors)

    def test_shared_work_can_have_two_credits(self):
        a = maker(_row=4, queue_action='add film', film_id='NEW-F1',
                  title='Same Work', year='2024', film_source='https://example.org/film')
        b = maker(_row=5, queue_action='add film', filmmaker_id='M2',
                  film_id='NEW-F1', title='Same Work', year='2024',
                  film_source='https://example.org/film')
        errors, _ = self.validate([a, b])
        self.assertFalse(any('NEW-F1' in e for e in errors), errors)

    def test_shared_title_alone_does_not_establish_coauthorship(self):
        a = maker(_row=4, queue_action='add film', film_id='NEW-F1',
                  title='Same Work', year='2024', film_source='https://example.org/first')
        b = maker(_row=5, queue_action='add film', filmmaker_id='M2',
                  film_id='NEW-F1', title='Same Work', year='2024',
                  film_source='https://example.org/second')
        errors, _ = self.validate([a, b])
        self.assertTrue(any('common credit source' in e for e in errors), errors)

    def test_existing_collision_is_reported_not_silently_repaired(self):
        a = published(title='One', year='2024')
        b = published(filmmaker_id='M2', title='Two', year='2025')
        notes = check.relation_notes([a, b])
        self.assertTrue(any('different titles' in n for n in notes), notes)

    def test_correction_cannot_move_credit_into_unrelated_work(self):
        pub = [published(title='Kuuvvaluk', film_id='F-OLD', year=''),
               published(filmmaker_id='M2', film_id='F-OTHER', title='Other Work', year='2020')]
        row = correction(queue_target='F-OLD', film_id='F-OTHER')
        errors, _ = self.validate([row], pub)
        self.assertTrue(any('after this correction film_id F-OTHER has different titles' in e for e in errors), errors)

    def test_codirectors_must_move_together(self):
        pub = [published(film_id='F-1', title='A Place', year='2020', co_directed_with='M2'),
               published(filmmaker_id='M2', film_id='F-1', title='A Place', year='2020', co_directed_with='M1')]
        alone = correction(queue_target='F-1', film_id='F-NEW')
        errors, _ = self.validate([alone], pub)
        self.assertTrue(any('co-director M2 stays on F-1' in e for e in errors), errors)
        both = [alone, correction(_row=5, filmmaker_id='M2', queue_target='F-1', film_id='F-NEW')]
        errors, _ = self.validate(both, pub)
        self.assertFalse(any('F-NEW' in e or 'stays on' in e for e in errors), errors)

    def test_sparse_fix_on_legacy_collision_is_not_blocked(self):
        pub = [published(film_id='F-1', title='One', year='2024'),
               published(filmmaker_id='M2', film_id='F-1', title='Two', year='2024')]
        errors, _ = self.validate([correction(queue_target='F-1', year='2024')], pub)
        self.assertFalse(any('after this correction' in e for e in errors), errors)

    def test_correction_cannot_duplicate_credit(self):
        pub = [published(film_id='F-OLD'), published(film_id='F-NEW')]
        errors, _ = self.validate([correction(queue_target='F-OLD', film_id='F-NEW')], pub)
        self.assertTrue(any('duplicate credit' in e for e in errors), errors)

    def test_partial_legacy_repair_does_not_create_conflict(self):
        pub = [published(title='One', year='2020'), published(filmmaker_id='M2', title='Two', year='2021')]
        errors, _ = self.validate([correction(year='2021')], pub)
        self.assertFalse(any('after this correction' in e for e in errors), errors)

    def test_title_and_year_conflicts_are_both_reported(self):
        self.assertEqual(check.film_conflict({'title': 'One', 'year': '2020'}, {'title': 'Two', 'year': '2021'}),
                         'different titles and different years')

    def test_published_profile_conflict_is_never_exempt(self):
        # Call the common published checker directly to avoid a workbook.
        errors, notes = [], []
        check.check_rows([
            published(_row=3),
            published(_row=4, nation='Other Nation', film_id='FILM-2'),
        ], L, 'Published', None, errors, notes)
        self.assertTrue(any('different nation' in e for e in errors), errors)


class AutoAcceptSerializationTest(unittest.TestCase):
    def test_preserves_original_csv_quoting_and_multiline_records(self):
        source = (
            'qid,queue_action,queue_status,review_note\n'
            'Q000001,lead,accepted,"A multiline, ""quoted"" note\nnext line"\n'
            'Q000002,correct,new,Unchanged\n'
        )
        fields, header, records = auto_accept.csv_with_original_spans(source)
        self.assertEqual(fields, ['qid', 'queue_action', 'queue_status', 'review_note'])
        self.assertEqual(header + ''.join(r['raw'] for r in records), source)
        self.assertEqual(records[0]['data']['queue_status'], 'accepted')
        self.assertEqual(records[1]['data']['queue_status'], 'new')

    def test_one_accepted_row_is_never_reserialized(self):
        with tempfile.TemporaryDirectory() as temp:
            os.makedirs(os.path.join(temp, 'queue'))
            os.makedirs(os.path.join(temp, 'master'))
            csv_path = os.path.join(temp, 'queue', 'proposals.csv')
            verify_path = os.path.join(temp, 'verify.json')
            original = (
                'qid,queue_action,queue_status,proposed_by,review_note\n'
                'Q000001,correct,accepted,Atlas research,"Keep, this protected ""quoted"" note\nand its next line"\n'
            )
            unreviewed = 'Q000002,correct,new,ChatGPT,Original note\n'
            with open(csv_path, 'w', encoding='utf-8', newline='') as file:
                file.write(original + unreviewed)
            with open(verify_path, 'w', encoding='utf-8') as file:
                json.dump([{'qid': 'Q000002',
                            'checks': {'evidence': {'fetch': 'ok'}}}], file)
            auto_accept.main(temp, verify_path)
            with open(csv_path, encoding='utf-8', newline='') as file:
                updated = file.read()
            self.assertTrue(updated.startswith(original), updated)
            self.assertIn('Q000002,correct,accepted,ChatGPT,', updated)
            self.assertNotEqual(updated, original + unreviewed)


class SourceAndAcceptRulesTest(unittest.TestCase):
    def test_auto_directing_credit_requires_role_link_to_name(self):
        import verify_queue
        self.assertFalse(verify_queue.explicit_directing_credit('Film Title. Director Jane Doe. Producer Ana Pérez.', 'Film Title', 'Ana Pérez'))
        self.assertFalse(verify_queue.explicit_directing_credit('Film Title. Filmmaker Ana Pérez.', 'Film Title', 'Ana Pérez'))
        self.assertTrue(verify_queue.explicit_directing_credit('Film Title. Realización: Ana Pérez.', 'Film Title', 'Ana Pérez'))

    def test_german_and_spanish_role_cues_count(self):
        import verify_queue
        self.assertTrue(verify_queue.local_credit(
            'Facing the Storm: Quinault Relocation Dokumentarfilm, USA 2024, Regie Mikayla Gingrey, 17:52 Min',
            'Facing the Storm: Quinault Relocation', 'Mikayla Gingrey'))
        self.assertTrue(verify_queue.local_credit('Kiej. Realización: Ana Pérez, 2020', 'Kiej', 'Ana Pérez'))

    def test_non_ascii_letters_are_kept_for_matching(self):
        import verify_queue
        self.assertEqual(verify_queue.norm('Łingít'), 'lingit')
        self.assertEqual(verify_queue.norm('Q’eqchi’'), verify_queue.norm("Q'eqchi'"))
        self.assertEqual(auto_accept.norm('ᐃᓄᒃᑎᑐᑦ Inuktitut'), 'ᐃᓄᒃᑎᑐᑦ inuktitut')

    def test_generic_filmmaker_cue_must_sit_before_the_name(self):
        import verify_queue
        self.assertTrue(verify_queue.local_credit('United By Water, 2017, 60 min. Filmmaker: Derrick LaMere', 'United By Water', 'Derrick LaMere'))
        self.assertFalse(verify_queue.local_credit('Filmmaker Ana Ruiz introduces United By Water, featuring Derrick LaMere.',
                                                   'United By Water', 'Derrick LaMere'))

    def test_every_conflicting_pair_is_reported(self):
        rows = [published(title='One'), published(filmmaker_id='M2', title='Two'), published(filmmaker_id='M3', title='Three')]
        notes = [n for n in check.relation_notes(rows) if n.startswith('RELATION film ')]
        self.assertEqual(len(notes), 3, notes)

    def test_film_id_move_is_held_for_review(self):
        with tempfile.TemporaryDirectory() as temp:
            os.makedirs(os.path.join(temp, 'queue'))
            os.makedirs(os.path.join(temp, 'master'))
            csv_path = os.path.join(temp, 'queue', 'proposals.csv')
            verify_path = os.path.join(temp, 'verify.json')
            with open(csv_path, 'w', encoding='utf-8', newline='') as file:
                file.write('qid,queue_action,queue_target,queue_status,proposed_by,film_id,review_note\n'
                           'Q000002,correct,F-OLD,new,ChatGPT,F-NEW,\n'
                           'Q000003,correct,F-OLD,new,ChatGPT,F-OLD,\n')
            with open(verify_path, 'w', encoding='utf-8') as file:
                json.dump([{'qid': q, 'checks': {'evidence': {'fetch': 'ok'}}} for q in ('Q000002', 'Q000003')], file)
            auto_accept.main(temp, verify_path)
            with open(csv_path, encoding='utf-8', newline='') as file:
                updated = file.read()
            self.assertIn('Q000002,correct,F-OLD,needs more,', updated)
            self.assertIn('moves a credit to another film_id', updated)
            self.assertIn('Q000003,correct,F-OLD,accepted,', updated)


if __name__ == '__main__':
    unittest.main()
