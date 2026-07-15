import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

export async function POST(request: Request) {
  try {
    const { userId } = await request.json();

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required.' }, { status: 400 });
    }

    if (!supabaseUrl || !supabaseServiceKey) {
      return NextResponse.json({ error: 'Database service keys not configured.' }, { status: 501 });
    }

    const supabaseServer = createClient(supabaseUrl, supabaseServiceKey);

    // Perform admin deletion of auth user
    // This will cascade delete from public.users due to the ON DELETE CASCADE constraint, 
    // which in turn cascades to delete logs, support tickets, and linking codes.
    const { error } = await supabaseServer.auth.admin.deleteUser(userId);

    if (error) {
      console.error('Error executing admin delete user:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    console.log(`Successfully deleted auth user: ${userId}`);
    return NextResponse.json({ success: true, message: 'User account and all related data deleted successfully.' });

  } catch (err: any) {
    console.error('Error in delete-account API:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
