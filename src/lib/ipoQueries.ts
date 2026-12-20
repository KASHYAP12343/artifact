import { supabase, IS_DEMO_MODE } from './supabase';
import { DEMO_IPOS, DEMO_PERSONS, buildDemoAllotmentsForIpo } from './demoData';
import type { IpoWithTotals, Person, Ipo, AllotmentWithPerson } from '../types';

export const ipoQueries = {
  async getPersons(): Promise<Person[]> {
    if (IS_DEMO_MODE) return DEMO_PERSONS;
    const { data, error } = await supabase
      .from('persons')
      .select('*')
      .order('sort_order', { ascending: true });
    
    if (error) throw error;
    return data || [];
  },

  async getIposFiltered(filterType: 'all' | 'first5' | 'thirdParty', limit?: number): Promise<IpoWithTotals[]> {
    if (IS_DEMO_MODE) {
      const list = filterType === 'thirdParty' ? DEMO_IPOS.slice(0, 6) : DEMO_IPOS;
      return limit ? list.slice(0, limit) : [...list];
    }
    const { data, error } = await supabase.rpc('get_ipos_filtered', {
      filter_type: filterType,
      row_limit: limit || null
    });
    
    if (error) throw error;
    return data || [];
  },

  async getIpoAllotments(ipoId: string): Promise<AllotmentWithPerson[]> {
    if (IS_DEMO_MODE) {
      return buildDemoAllotmentsForIpo(ipoId);
    }
    const { data, error } = await supabase.rpc('get_ipo_allotments', {
      p_ipo_id: ipoId
    });
    
    if (error) throw error;
    return data || [];
  },

  async createIpo(ipoData: Partial<Ipo>, allotmentRows: { person_id: string; category: string; allotted: number; profit: number }[]) {
    if (IS_DEMO_MODE) {
      const newId = `demo-ipo-${Date.now()}`;
      const r = allotmentRows.filter((a) => a.category === 'RETAIL');
      const b = allotmentRows.filter((a) => a.category === 'BHNI');
      const s = allotmentRows.filter((a) => a.category === 'SHNI');
      const rAll = r.reduce((sum, a) => sum + a.allotted, 0);
      const rProf = r.reduce((sum, a) => sum + a.profit, 0);
      const bAll = b.reduce((sum, a) => sum + a.allotted, 0);
      const bProf = b.reduce((sum, a) => sum + a.profit, 0);
      const sAll = s.reduce((sum, a) => sum + a.allotted, 0);
      const sProf = s.reduce((sum, a) => sum + a.profit, 0);
      const created: IpoWithTotals = {
        id: newId,
        name: ipoData.name || 'Demo IPO',
        ipo_type: ipoData.ipo_type || 'Mainboard',
        ipo_date: ipoData.ipo_date || new Date().toISOString().slice(0, 10),
        closing_date: ipoData.closing_date || null,
        listing_date: ipoData.listing_date || null,
        fy: ipoData.fy || 'FY27',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        retail_alloted: rAll,
        retail_profit: rProf,
        bhni_alloted: bAll,
        bhni_profit: bProf,
        shni_alloted: sAll,
        shni_profit: sProf,
        total_profit: rProf + bProf + sProf,
      };
      DEMO_IPOS.unshift(created);
      return created;
    }
    // Insert IPO
    const { data: ipo, error: ipoError } = await supabase
      .from('ipos')
      .insert(ipoData)
      .select()
      .single();
      
    if (ipoError) throw ipoError;

    // Insert allotments
    if (allotmentRows.length > 0) {
      const allotmentsToInsert = allotmentRows.map(row => ({
        ipo_id: ipo.id,
        person_id: row.person_id,
        category: row.category,
        allotted: row.allotted,
        profit: row.profit
      }));

      const { error: allocError } = await supabase
        .from('allotments')
        .insert(allotmentsToInsert);
        
      if (allocError) {
        // Rollback IPO creation (since RPC transaction isn't standard in js client yet)
        await supabase.from('ipos').delete().eq('id', ipo.id);
        throw allocError;
      }
    }
    return ipo;
  },

  async updateIpo(ipoId: string, ipoData: Partial<Ipo>, newAllotmentRows: { person_id: string; category: string; allotted: number; profit: number }[]) {
    if (IS_DEMO_MODE) {
      const idx = DEMO_IPOS.findIndex((i) => i.id === ipoId);
      if (idx !== -1) {
        const cur = DEMO_IPOS[idx]!;
        const r = newAllotmentRows.filter((a) => a.category === 'RETAIL');
        const b = newAllotmentRows.filter((a) => a.category === 'BHNI');
        const s = newAllotmentRows.filter((a) => a.category === 'SHNI');
        const rProf = r.reduce((sum, a) => sum + a.profit, 0);
        const bProf = b.reduce((sum, a) => sum + a.profit, 0);
        const sProf = s.reduce((sum, a) => sum + a.profit, 0);
        DEMO_IPOS[idx] = {
          ...cur,
          ...ipoData,
          retail_alloted: r.reduce((sum, a) => sum + a.allotted, 0),
          retail_profit: rProf,
          bhni_alloted: b.reduce((sum, a) => sum + a.allotted, 0),
          bhni_profit: bProf,
          shni_alloted: s.reduce((sum, a) => sum + a.allotted, 0),
          shni_profit: sProf,
          total_profit: rProf + bProf + sProf,
          updated_at: new Date().toISOString(),
        };
      }
      return true;
    }
    // Update IPO
    const { data: updatedIpos, error: ipoError } = await supabase
      .from('ipos')
      .update({ ...ipoData, updated_at: new Date().toISOString() })
      .eq('id', ipoId)
      .select();
      
    if (ipoError) throw ipoError;
    if (!updatedIpos || updatedIpos.length === 0) {
      throw new Error("Update blocked by database security (RLS). Please ensure your account has Editor permissions in Supabase.");
    }

    // Delete existing allotments
    const { error: deleteError } = await supabase
      .from('allotments')
      .delete()
      .eq('ipo_id', ipoId);
      
    if (deleteError) throw deleteError;

    // Insert new allotments
    if (newAllotmentRows.length > 0) {
      const allotmentsToInsert = newAllotmentRows.map(row => ({
        ipo_id: ipoId,
        person_id: row.person_id,
        category: row.category,
        allotted: row.allotted,
        profit: row.profit
      }));

      const { error: insertError } = await supabase
        .from('allotments')
        .insert(allotmentsToInsert);
        
      if (insertError) throw insertError;
    }
    
    return true;
  },

  async deleteIpo(ipoId: string) {
    if (IS_DEMO_MODE) {
      const idx = DEMO_IPOS.findIndex((i) => i.id === ipoId);
      if (idx !== -1) DEMO_IPOS.splice(idx, 1);
      return true;
    }
    const { error } = await supabase
      .from('ipos')
      .delete()
      .eq('id', ipoId);
      
    if (error) throw error;
    return true;
  }
};
