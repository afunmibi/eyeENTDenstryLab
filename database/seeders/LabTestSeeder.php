<?php

namespace Database\Seeders;

use App\Models\LabTest;
use Illuminate\Database\Seeder;

class LabTestSeeder extends Seeder
{
    public function run(): void
    {
        $tests = [
            ['name' => 'Complete Blood Count (CBC)', 'code' => 'CBC', 'category' => 'Hematology', 'price' => 1500, 'sample_type' => 'Blood', 'turnaround_hours' => 4],
            ['name' => 'Malaria Parasite', 'code' => 'MP', 'category' => 'Microbiology', 'price' => 800, 'sample_type' => 'Blood', 'turnaround_hours' => 2],
            ['name' => 'Urinalysis', 'code' => 'U/A', 'category' => 'Clinical Pathology', 'price' => 600, 'sample_type' => 'Urine', 'turnaround_hours' => 2],
            ['name' => 'Blood Glucose (Fasting)', 'code' => 'FBS', 'category' => 'Biochemistry', 'price' => 400, 'sample_type' => 'Blood', 'turnaround_hours' => 1],
            ['name' => 'Lipid Profile', 'code' => 'LIPID', 'category' => 'Biochemistry', 'price' => 1200, 'sample_type' => 'Blood', 'turnaround_hours' => 4],
            ['name' => 'Liver Function Test', 'code' => 'LFT', 'category' => 'Biochemistry', 'price' => 1500, 'sample_type' => 'Blood', 'turnaround_hours' => 4],
            ['name' => 'Renal Function Test', 'code' => 'RFT', 'category' => 'Biochemistry', 'price' => 1200, 'sample_type' => 'Blood', 'turnaround_hours' => 4],
            ['name' => 'Thyroid Function Test', 'code' => 'TFT', 'category' => 'Biochemistry', 'price' => 1800, 'sample_type' => 'Blood', 'turnaround_hours' => 24],
            ['name' => 'Pregnancy Test', 'code' => 'PREGT', 'category' => 'Immunology', 'price' => 500, 'sample_type' => 'Urine', 'turnaround_hours' => 1],
            ['name' => 'HIV Test', 'code' => 'HIV', 'category' => 'Immunology', 'price' => 1000, 'sample_type' => 'Blood', 'turnaround_hours' => 2],
            ['name' => 'Hepatitis B Surface Antigen', 'code' => 'HBsAg', 'category' => 'Immunology', 'price' => 900, 'sample_type' => 'Blood', 'turnaround_hours' => 4],
            ['name' => 'Widal Test', 'code' => 'WIDAL', 'category' => 'Microbiology', 'price' => 700, 'sample_type' => 'Blood', 'turnaround_hours' => 24],
            ['name' => 'Stool Analysis', 'code' => 'STOOL', 'category' => 'Microbiology', 'price' => 500, 'sample_type' => 'Stool', 'turnaround_hours' => 4],
            ['name' => 'Serum Electrolytes', 'code' => 'ELYTE', 'category' => 'Biochemistry', 'price' => 1000, 'sample_type' => 'Blood', 'turnaround_hours' => 2],
            ['name' => 'Blood Culture', 'code' => 'BCULT', 'category' => 'Microbiology', 'price' => 2000, 'sample_type' => 'Blood', 'turnaround_hours' => 72],
            ['name' => 'Urine Culture', 'code' => 'UCULT', 'category' => 'Microbiology', 'price' => 1500, 'sample_type' => 'Urine', 'turnaround_hours' => 48],
            ['name' => 'Coagulation Profile', 'code' => 'COAG', 'category' => 'Hematology', 'price' => 2000, 'sample_type' => 'Blood', 'turnaround_hours' => 4],
            ['name' => 'Cardiac Enzymes (Troponin)', 'code' => 'TROP', 'category' => 'Biochemistry', 'price' => 2500, 'sample_type' => 'Blood', 'turnaround_hours' => 2],
            ['name' => 'HbA1c', 'code' => 'HBA1C', 'category' => 'Biochemistry', 'price' => 1500, 'sample_type' => 'Blood', 'turnaround_hours' => 4],
            ['name' => 'Vitamin D', 'code' => 'VITD', 'category' => 'Biochemistry', 'price' => 2500, 'sample_type' => 'Blood', 'turnaround_hours' => 24],
            ['name' => 'Serum Uric Acid', 'code' => 'URIC', 'category' => 'Biochemistry', 'price' => 600, 'sample_type' => 'Blood', 'turnaround_hours' => 2],
            ['name' => 'C-Reactive Protein', 'code' => 'CRP', 'category' => 'Immunology', 'price' => 800, 'sample_type' => 'Blood', 'turnaround_hours' => 2],
        ];

        foreach ($tests as $test) {
            LabTest::create($test);
        }
    }
}
